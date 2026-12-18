import { describe, expect, test } from 'bun:test'
import { createAssetResolver } from '../assets'

function fakeHttp(reply: (body: any) => { status: number; body: any }) {
    const calls: any[] = []
    return {
        calls,
        http: {
            post: async (options: { url: string; body?: any }) => {
                calls.push(options)
                return reply(options.body)
            },
        },
    }
}

const echo = (body: any) => ({
    status: 200,
    body: body.urls.map((url: string) => ({
        url,
        external_asset_path: `external/${url.length}`,
    })),
})

describe('createAssetResolver', () => {
    test('pede ao Discord e devolve as chaves mp:', async () => {
        const { http, calls } = fakeHttp(echo)
        const resolve = createAssetResolver(() => http)
        expect(await resolve('1', ['https://a.com/x.png'])).toEqual({
            'https://a.com/x.png': 'mp:external/19',
        })
        expect(calls).toEqual([
            {
                url: '/applications/1/external-assets',
                body: { urls: ['https://a.com/x.png'] },
            },
        ])
    })

    test('guarda o que já resolveu e só pede o que falta', async () => {
        const { http, calls } = fakeHttp(echo)
        const resolve = createAssetResolver(() => http)
        await resolve('1', ['https://a.com/x.png'])
        const result = await resolve('1', [
            'https://a.com/x.png',
            'https://b.com/y.png',
        ])
        expect(Object.keys(result)).toEqual([
            'https://a.com/x.png',
            'https://b.com/y.png',
        ])
        expect(calls).toHaveLength(2)
        expect(calls[1].body).toEqual({ urls: ['https://b.com/y.png'] })
    })

    test('o cache é separado por aplicativo', async () => {
        const { http, calls } = fakeHttp(echo)
        const resolve = createAssetResolver(() => http)
        await resolve('1', ['https://a.com/x.png'])
        await resolve('2', ['https://a.com/x.png'])
        expect(calls).toHaveLength(2)
    })

    test('erro do Discord não quebra e não guarda nada', async () => {
        let fail = true
        const { http, calls } = fakeHttp(body =>
            fail ? { status: 400, body: { message: 'x' } } : echo(body),
        )
        const resolve = createAssetResolver(() => http)
        expect(await resolve('1', ['https://a.com/x.png'])).toEqual({})
        fail = false
        expect(await resolve('1', ['https://a.com/x.png'])).toEqual({
            'https://a.com/x.png': 'mp:external/19',
        })
        expect(calls).toHaveLength(2)
    })

    test('exceção do HTTP também não quebra', async () => {
        const resolve = createAssetResolver(() => ({
            post: async () => {
                throw new Error('sem rede')
            },
        }))
        expect(await resolve('1', ['https://a.com/x.png'])).toEqual({})
    })

    test('nada para pedir não chama o Discord', async () => {
        const { http, calls } = fakeHttp(echo)
        expect(await createAssetResolver(() => http)('1', [])).toEqual({})
        expect(calls).toHaveLength(0)
    })
})
