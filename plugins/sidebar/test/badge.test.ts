import { describe, expect, test } from 'bun:test'
import { badgeText } from '../badge'

describe('badgeText', () => {
    test('esconde zero, vazio e valores inválidos', () => {
        for (const value of [0, -1, null, undefined, Number.NaN, 0.5])
            expect(badgeText(value)).toBeNull()
    })

    test('mostra o número e limita em 99+', () => {
        expect(badgeText(1)).toBe('1')
        expect(badgeText(7.9)).toBe('7')
        expect(badgeText(99)).toBe('99')
        expect(badgeText(150)).toBe('99+')
    })
})
