import { describe, expect, test } from 'bun:test'
import {
    createPremiumClient,
    isPremiumCacheValid,
    PremiumCacheMs,
} from '../premium'

function fakeFetch(
    reply: (
        url: string,
        init?: RequestInit,
    ) => { status?: number; json?: unknown },
) {
    const calls: { url: string; init?: RequestInit }[] = []
    const fetch = (async (url: string, init?: RequestInit) => {
        calls.push({ url, init })
        const { status = 200, json } = reply(url, init)
        return { ok: status < 400, status, json: async () => json } as Response
    }) as typeof globalThis.fetch
    return { fetch, calls }
}

const user = '123456789012345678'

describe('premium client', () => {
    test('servidor travado não prende o AutoQuest', async () => {
        const hang = ((_: string, init?: RequestInit) =>
            new Promise((_, reject) =>
                init?.signal?.addEventListener('abort', () =>
                    reject(new Error('abort')),
                ),
            )) as unknown as typeof globalThis.fetch
        const client = createPremiumClient('https://api.test', hang, 5)
        await expect(client.isPremium(user)).rejects.toThrow('Sem conexão')
    })

    test('consulta o premium do usuário', async () => {
        const { fetch, calls } = fakeFetch(() => ({
            json: { premium: true, sources: [] },
        }))
        const client = createPremiumClient('https://api.test/', fetch)
        expect(await client.isPremium(user)).toBe(true)
        expect(calls[0]?.url).toBe(`https://api.test/premium/${user}`)
    })

    test('cria o pagamento com o id e o nome', async () => {
        const { fetch, calls } = fakeFetch(() => ({
            status: 201,
            json: { id: 'pay_1', status: 'pending' },
        }))
        const client = createPremiumClient('https://api.test', fetch)
        expect((await client.checkout(user, 'fulano')).id).toBe('pay_1')
        expect(calls[0]?.init?.method).toBe('POST')
        expect(JSON.parse(String(calls[0]?.init?.body))).toEqual({
            userId: user,
            username: 'fulano',
        })
    })

    test('consulta o pagamento pelo id', async () => {
        const { fetch, calls } = fakeFetch(() => ({
            json: { id: 'a/b', status: 'paid', premium: true },
        }))
        const client = createPremiumClient('https://api.test', fetch)
        expect((await client.payment('a/b')).status).toBe('paid')
        expect(calls[0]?.url).toBe('https://api.test/checkout/a%2Fb')
    })

    test('traduz os erros da API', async () => {
        const make = (status: number, error?: string) =>
            createPremiumClient(
                'https://api.test',
                fakeFetch(() => ({ status, json: { error } })).fetch,
            )
        await expect(
            make(409, 'ALREADY_PREMIUM').checkout(user, 'a'),
        ).rejects.toThrow('Você já tem o Premium')
        await expect(
            make(429, 'RATE_LIMITED').checkout(user, 'a'),
        ).rejects.toThrow('Muitas tentativas')
        await expect(
            make(502, 'PAYMENT_PROVIDER_ERROR').checkout(user, 'a'),
        ).rejects.toThrow('pagamento')
        await expect(make(500).isPremium(user)).rejects.toThrow('HTTP 500')
    })

    test('erro de rede vira mensagem clara', async () => {
        const client = createPremiumClient('https://api.test', (async () => {
            throw new TypeError('Network request failed')
        }) as unknown as typeof fetch)
        await expect(client.isPremium(user)).rejects.toThrow(
            'Sem conexão com o servidor do HueCord',
        )
    })
})

describe('cache do premium', () => {
    test('vale por 24 horas para o mesmo usuário', () => {
        const cache = { userId: user, premium: true, checkedAt: 0 }
        expect(isPremiumCacheValid(cache, user, PremiumCacheMs - 1)).toBe(true)
        expect(isPremiumCacheValid(cache, user, PremiumCacheMs)).toBe(false)
        expect(isPremiumCacheValid(cache, '999999999999999999', 1)).toBe(false)
        expect(isPremiumCacheValid(undefined, user, 1)).toBe(false)
    })
})
