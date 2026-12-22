import { describe, expect, test } from 'bun:test'
import { createHold } from '../hold'

function setup(input?: { insertText(...args: unknown[]): void }) {
    const errors: string[] = []
    const queue: (() => void)[] = []
    const hold = createHold({
        inputFor: () => input,
        report: message => void errors.push(message),
        later: run => void queue.push(run),
    })
    return {
        errors,
        hold,
        flush: () => {
            for (const run of queue.splice(0)) run()
        },
    }
}

describe('createHold', () => {
    test('põe o GIF na caixa só depois que o Discord termina o toque', async () => {
        const calls: unknown[][] = []
        const { hold, flush } = setup({
            insertText: (...args) => void calls.push(args),
        })
        const result = hold('1', 'https://tenor.com/x')
        expect(result).toBeInstanceOf(Promise)
        expect(calls).toEqual([])
        flush()
        expect(calls).toEqual([['https://tenor.com/x', null, true]])
        await result
    })

    test('sem caixa de mensagem avisa em vez de quebrar', () => {
        const { hold, flush, errors } = setup()
        hold('1', 'https://tenor.com/x')
        flush()
        expect(errors).toHaveLength(1)
    })

    test('erro ao inserir não derruba o app', () => {
        const { hold, flush, errors } = setup({
            insertText: () => {
                throw new Error('view sumiu')
            },
        })
        hold('1', 'https://tenor.com/x')
        expect(flush).not.toThrow()
        expect(errors[0]).toContain('view sumiu')
    })

    test('mensagem sem texto é ignorada', () => {
        const calls: unknown[][] = []
        const { hold, flush, errors } = setup({
            insertText: (...args) => void calls.push(args),
        })
        hold('1', undefined)
        flush()
        expect(calls).toEqual([])
        expect(errors).toEqual([])
    })
})
