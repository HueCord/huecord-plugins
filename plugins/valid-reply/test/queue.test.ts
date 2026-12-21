import { describe, expect, test } from 'bun:test'
import { createFetchQueue } from '../queue'
import type { FetchOutcome } from '../queue'
import type { Reference } from '../reference'

const ref = (messageId: string, channelId = '1'): Reference => ({
    channelId,
    messageId,
})

function setup(
    respond: (reference: Reference, call: number) => FetchOutcome<string>,
    options: { maxPending?: number } = {},
) {
    let clock = 0
    const calls: string[] = []
    const found: string[] = []
    const waits: number[] = []

    const queue = createFetchQueue<string>({
        fetch: async reference => {
            calls.push(reference.messageId)
            return respond(reference, calls.length)
        },
        onFound: (reference, message) =>
            found.push(`${reference.messageId}=${message}`),
        wait: async ms => {
            waits.push(ms)
            clock += ms
        },
        now: () => clock,
        intervalMs: 100,
        missTtlMs: 1000,
        failTtlMs: 300,
        ...options,
    })

    return {
        queue,
        calls,
        found,
        waits,
        advance: (ms: number) => {
            clock += ms
        },
    }
}

describe('createFetchQueue', () => {
    test('busca e avisa quando acha', async () => {
        const { queue, calls, found } = setup(reference => ({
            kind: 'found',
            message: `msg${reference.messageId}`,
        }))

        expect(queue.request(ref('2'))).toBe(true)
        await queue.idle()

        expect(calls).toEqual(['2'])
        expect(found).toEqual(['2=msg2'])
    })

    test('pedidos repetidos viram uma busca só', async () => {
        const { queue, calls } = setup(() => ({ kind: 'found', message: 'x' }))

        queue.request(ref('2'))
        expect(queue.request(ref('2'))).toBe(false)
        expect(queue.request(ref('2'))).toBe(false)
        await queue.idle()

        expect(calls).toEqual(['2'])
    })

    test('mensagem já achada não é buscada de novo', async () => {
        const { queue, calls } = setup(() => ({ kind: 'found', message: 'x' }))

        queue.request(ref('2'))
        await queue.idle()
        expect(queue.request(ref('2'))).toBe(false)

        expect(calls).toEqual(['2'])
    })

    test('esquecer permite buscar de novo', async () => {
        const { queue, calls } = setup(() => ({ kind: 'found', message: 'x' }))

        queue.request(ref('2'))
        await queue.idle()
        queue.forget(ref('2'))
        expect(queue.request(ref('2'))).toBe(true)
        await queue.idle()

        expect(calls).toEqual(['2', '2'])
    })

    test('espera entre uma busca e outra', async () => {
        const { queue, calls, waits } = setup(() => ({
            kind: 'found',
            message: 'x',
        }))

        queue.request(ref('2'))
        queue.request(ref('3'))
        queue.request(ref('4'))
        await queue.idle()

        expect(calls).toEqual(['2', '3', '4'])
        expect(waits).toEqual([100, 100, 100])
    })

    test('mensagem inexistente fica um tempo sem nova busca', async () => {
        const { queue, calls, advance } = setup(() => ({ kind: 'missing' }))

        queue.request(ref('2'))
        await queue.idle()
        expect(queue.request(ref('2'))).toBe(false)

        advance(1000)
        expect(queue.request(ref('2'))).toBe(true)
        await queue.idle()

        expect(calls).toEqual(['2', '2'])
    })

    test('falha temporária espera menos', async () => {
        const { queue, calls, advance } = setup(() => ({ kind: 'failed' }))

        queue.request(ref('2'))
        await queue.idle()
        expect(queue.request(ref('2'))).toBe(false)

        advance(200)
        expect(queue.request(ref('2'))).toBe(true)
        await queue.idle()

        expect(calls).toEqual(['2', '2'])
    })

    test('limite de requisições espera e tenta de novo primeiro', async () => {
        const { queue, calls, found, waits } = setup((reference, call) =>
            call === 1
                ? { kind: 'limited', retryAfterMs: 2000 }
                : { kind: 'found', message: reference.messageId },
        )

        queue.request(ref('2'))
        queue.request(ref('3'))
        await queue.idle()

        expect(calls).toEqual(['2', '2', '3'])
        expect(found).toEqual(['2=2', '3=3'])
        expect(waits[0]).toBe(2000)
    })

    test('desiste depois de várias vezes no limite', async () => {
        const { queue, calls } = setup(() => ({
            kind: 'limited',
            retryAfterMs: 10,
        }))

        queue.request(ref('2'))
        await queue.idle()

        expect(calls).toEqual(['2', '2', '2'])
        expect(queue.request(ref('2'))).toBe(false)
    })

    test('erro inesperado conta como falha', async () => {
        let clock = 0
        const queue = createFetchQueue<string>({
            fetch: () => Promise.reject(new Error('boom')),
            onFound: () => {},
            wait: async ms => {
                clock += ms
            },
            now: () => clock,
        })

        queue.request(ref('2'))
        await queue.idle()
        expect(queue.request(ref('2'))).toBe(false)
    })

    test('não deixa a fila crescer sem limite', async () => {
        const { queue, calls } = setup(
            () => ({ kind: 'found', message: 'x' }),
            {
                maxPending: 2,
            },
        )

        expect(queue.request(ref('2'))).toBe(true)
        expect(queue.request(ref('3'))).toBe(true)
        expect(queue.request(ref('4'))).toBe(false)
        await queue.idle()

        expect(calls).toEqual(['2', '3'])
    })

    test('parar cancela o que falta', async () => {
        const { queue, calls } = setup(() => ({ kind: 'found', message: 'x' }))

        queue.request(ref('2'))
        queue.request(ref('3'))
        queue.stop()
        await queue.idle()

        expect(calls.length).toBeLessThanOrEqual(1)
        expect(queue.request(ref('4'))).toBe(false)
    })
})
