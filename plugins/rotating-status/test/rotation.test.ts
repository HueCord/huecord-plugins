import { describe, expect, test } from 'bun:test'
import {
    customStatusOf,
    isDue,
    MinIntervalMinutes,
    nextIndex,
    usablePhrases,
} from '../rotation'

describe('usablePhrases', () => {
    test('descarta frases sem texto e sem emoji', () =>
        expect(
            usablePhrases([
                { text: 'Jogando', emoji: '🎮' },
                { text: '   ', emoji: '' },
                { text: '', emoji: '☕' },
            ]),
        ).toEqual([
            { text: 'Jogando', emoji: '🎮' },
            { text: '', emoji: '☕' },
        ]))
})

describe('nextIndex', () => {
    test('segue em sequência e volta ao início', () => {
        expect(nextIndex(-1, 3, 'sequential')).toBe(0)
        expect(nextIndex(0, 3, 'sequential')).toBe(1)
        expect(nextIndex(2, 3, 'sequential')).toBe(0)
    })

    test('recomeça quando a lista diminui', () =>
        expect(nextIndex(7, 3, 'sequential')).toBe(0))

    test('no modo aleatório nunca repete a frase atual', () => {
        for (const roll of [0, 0.3, 0.5, 0.99])
            expect(nextIndex(1, 3, 'random', () => roll)).not.toBe(1)
    })

    test('no modo aleatório cobre todas as outras frases', () => {
        const seen = new Set(
            [0, 0.34, 0.67, 0.99].map(roll =>
                nextIndex(0, 4, 'random', () => roll),
            ),
        )
        expect([...seen].sort()).toEqual([1, 2, 3])
    })

    test('no modo aleatório a primeira troca pode cair em qualquer frase', () => {
        expect(nextIndex(-1, 3, 'random', () => 0)).toBe(0)
        expect(nextIndex(-1, 3, 'random', () => 0.99)).toBe(2)
    })

    test('com uma frase só fica sempre nela', () => {
        expect(nextIndex(0, 1, 'random', () => 0.9)).toBe(0)
        expect(nextIndex(0, 1, 'sequential')).toBe(0)
    })
})

describe('isDue', () => {
    const minute = 60_000

    test('troca quando o intervalo passou', () => {
        expect(isDue(0, 10, 10 * minute)).toBe(true)
        expect(isDue(0, 10, 10 * minute - 1)).toBe(false)
    })

    test(`nunca troca em menos de ${MinIntervalMinutes} minutos`, () => {
        expect(isDue(0, 1, 4 * minute)).toBe(false)
        expect(isDue(0, 1, 5 * minute)).toBe(true)
    })

    test('troca logo quando nunca trocou', () =>
        expect(isDue(0, 10, Date.now())).toBe(true))

    test('não troca quando o relógio voltou no tempo', () =>
        expect(isDue(20 * minute, 5, 10 * minute)).toBe(false))
})

describe('customStatusOf', () => {
    test('monta o status sem validade e com o emoji Unicode', () =>
        expect(
            customStatusOf({ text: ' Jogando ', emoji: ' 🎮 ' }, 1234),
        ).toEqual({
            text: 'Jogando',
            emojiId: '0',
            emojiName: '🎮',
            expiresAtMs: '0',
            createdAtMs: '1234',
        }))
})
