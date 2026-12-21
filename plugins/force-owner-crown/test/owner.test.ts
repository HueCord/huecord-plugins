import { describe, expect, test } from 'bun:test'
import { visibleOwnerId } from '../owner'

describe('visibleOwnerId', () => {
    test('sempre devolve o dono do servidor', () =>
        expect(visibleOwnerId({ id: '1', ownerId: '42' })).toBe('42'))

    test('sem servidor não há dono', () => {
        expect(visibleOwnerId(undefined)).toBeUndefined()
        expect(visibleOwnerId(null)).toBeUndefined()
    })

    test('servidor sem dono conhecido', () =>
        expect(visibleOwnerId({ id: '1' })).toBeUndefined())
})
