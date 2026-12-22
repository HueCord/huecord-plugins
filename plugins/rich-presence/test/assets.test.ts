import { describe, expect, test } from 'bun:test'
import { AppId } from '../activity'
import { createImageResolver } from '../assets'

type Reply = { status: number; body: any }
type Handler = (body: any) => Reply | Promise<Reply>

const External = `/applications/${AppId}/external-assets`
const Refresh = '/attachments/refresh-urls'
const Unfurl = '/unfurler/embed-urls'

function fake(handlers: Record<string, Handler>) {
    const calls: [string, any][] = []
    let time = 0
    const resolve = createImageResolver(
        () => ({
            post: async ({ url, body }) => {
                calls.push([url, body])
                const handler = handlers[url]
                if (!handler) throw { status: 404 }
                return handler(body)
            },
        }),
        () => time,
    )
    return {
        calls,
        resolve,
        advance: (ms: number) => {
            time += ms
        },
    }
}

const external: Handler = ({ urls }) => ({
    status: 200,
    body: urls.map((url: string) => ({
        url,
        external_asset_path: `external/h/${url.replace('://', '/')}`,
    })),
})

describe('createImageResolver', () => {
    test('imagem direta usa o proxy do Discord e fica guardada', async () => {
        const { resolve, calls } = fake({ [External]: external })
        const expected = { key: 'mp:external/h/https/a.com/x.png' }
        expect(await resolve('https://a.com/x.png?utm_source=a')).toEqual(
            expected,
        )
        expect(await resolve('https://a.com/x.png')).toEqual(expected)
        expect(calls).toEqual([[External, { urls: ['https://a.com/x.png'] }]])
    })

    test('vazio não faz pedido', async () => {
        const { resolve, calls } = fake({})
        expect(await resolve('')).toEqual({})
        expect(await resolve('logo')).toEqual({ problem: 'invalid' })
        expect(calls).toHaveLength(0)
    })

    test('anexo do chat ganha assinatura nova e renova antes de vencer', async () => {
        const { resolve, calls, advance } = fake({
            [Refresh]: ({ attachment_urls: [original] }) => ({
                status: 200,
                body: {
                    refreshed_urls: [
                        {
                            original,
                            refreshed: `${original}?ex=${(86_400).toString(16)}&is=0&hm=ab&`,
                        },
                    ],
                },
            }),
        })
        const link = 'https://media.discordapp.net/attachments/1/2/a.png?ex=1'
        const found = await resolve(link)
        expect(found.key).toBe('mp:attachments/1/2/a.png?ex=15180&is=0&hm=ab')
        expect(found.expiresAt).toBe(82_800_000)
        await resolve(link)
        expect(calls).toHaveLength(1)
        advance(82_800_000)
        await resolve(link)
        expect(calls).toHaveLength(2)
    })

    test('página usa a imagem que o Discord acha nela', async () => {
        const { resolve } = fake({
            [External]: external,
            [Unfurl]: () => ({
                status: 200,
                body: {
                    embeds: [
                        { thumbnail: { url: 'https://i.ibb.co/z/foto.jpg' } },
                    ],
                },
            }),
        })
        expect(await resolve('https://ibb.co/z')).toEqual({
            key: 'mp:external/h/https/i.ibb.co/z/foto.jpg',
        })
    })

    test('página sem imagem avisa', async () => {
        const { resolve } = fake({
            [Unfurl]: () => ({ status: 200, body: { embeds: [] } }),
        })
        expect(await resolve('https://a.com/pagina')).toEqual({
            problem: 'no-image',
        })
    })

    test('imagem de link enorme usa o proxy da prévia', async () => {
        const long = `https://a.com/${'x'.repeat(250)}.png`
        const { resolve } = fake({
            [Unfurl]: () => ({
                status: 200,
                body: {
                    embeds: [
                        {
                            image: {
                                url: long,
                                proxy_url:
                                    'https://images-ext-1.discordapp.net/external/curto',
                            },
                        },
                    ],
                },
            }),
        })
        expect(await resolve(long)).toEqual({ key: 'mp:external/curto' })
    })

    test('chave acima do limite do Discord avisa em vez de sumir', async () => {
        const { resolve } = fake({
            [External]: () => ({
                status: 200,
                body: [
                    {
                        url: 'https://a.com/x.png',
                        external_asset_path: 'e'.repeat(400),
                    },
                ],
            }),
        })
        expect(await resolve('https://a.com/x.png')).toEqual({
            problem: 'too-long',
        })
    })

    test('erro de rede avisa, não fica guardado e tenta de novo', async () => {
        let fail = true
        const { resolve } = fake({
            [External]: body => {
                if (fail) throw { status: 503 }
                return external(body)
            },
        })
        expect(await resolve('https://a.com/x.png')).toEqual({
            problem: 'failed',
        })
        fail = false
        expect((await resolve('https://a.com/x.png')).key).toBeString()
    })

    test('página sem imagem fica guardada por um tempo', async () => {
        const { resolve, calls, advance } = fake({
            [Unfurl]: () => ({ status: 200, body: { embeds: [] } }),
        })
        await resolve('https://a.com/pagina')
        await resolve('https://a.com/pagina')
        expect(calls).toHaveLength(1)
        advance(10 * 60 * 1000)
        await resolve('https://a.com/pagina')
        expect(calls).toHaveLength(2)
    })

    test('se o proxy recusar a imagem da página, usa o da prévia', async () => {
        const { resolve } = fake({
            [Unfurl]: () => ({
                status: 200,
                body: {
                    embeds: [
                        {
                            thumbnail: {
                                url: 'https://a.com/x.png',
                                proxy_url:
                                    'https://images-ext-1.discordapp.net/external/h/https/a.com/x.png',
                            },
                        },
                    ],
                },
            }),
        })
        expect(await resolve('https://a.com/pagina')).toEqual({
            key: 'mp:external/h/https/a.com/x.png',
        })
    })
})
