import { describe, expect, test } from 'bun:test'
import { MAX_LEN, normalizeLength, randomName } from '../js/name'

describe('nome aleatório', () => {
    test('tamanho com vírgula ou enorme não estraga o nome nem o envio', () => {
        expect(normalizeLength(10.5)).toBe(10)
        expect(normalizeLength('12')).toBe(12)
        expect(normalizeLength(1e9)).toBe(MAX_LEN)
        expect(normalizeLength(Number.POSITIVE_INFINITY)).toBe(MAX_LEN)
    })

    test('tamanho inválido é recusado', () => {
        for (const value of [0, 0.5, -3, Number.NaN, undefined, 'abc'])
            expect(normalizeLength(value)).toBeUndefined()
    })

    test('usa só os caracteres escolhidos', () =>
        expect(randomName('ab', 40)).toMatch(/^[ab]{40}$/))
})
