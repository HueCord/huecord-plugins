import { expect, test } from 'bun:test'
import { createRestApi } from '../rest'

test('erros do Discord viram respostas com o status', async () => {
    const api = createRestApi(() => ({
        get: async () => ({ status: 200, body: [1] }),
        del: async () => {
            throw { status: 429, body: { retry_after: 1 } }
        },
    }))
    expect(await api.get('/x')).toEqual({ status: 200, body: [1] })
    expect(await api.del('/y')).toEqual({
        status: 429,
        body: { retry_after: 1 },
    })
})

test('falha de rede vira status 0', async () => {
    const api = createRestApi(() => {
        throw new Error('sem internet')
    })
    expect((await api.get('/x')).status).toBe(0)
})

test('repassa o contexto e os cabeçalhos da resposta', async () => {
    const seen: unknown[] = []
    const api = createRestApi(() => ({
        get: async () => ({ status: 200, body: [] }),
        del: async options => {
            seen.push(options)
            throw { status: 429, body: {}, headers: { 'retry-after': '3' } }
        },
    }))
    expect(await api.del('/y', { context: { location: 'Friends' } })).toEqual({
        status: 429,
        body: {},
        headers: { 'retry-after': '3' },
    })
    expect(seen).toEqual([{ url: '/y', context: { location: 'Friends' } }])
})
