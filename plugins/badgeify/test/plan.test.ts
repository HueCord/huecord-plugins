import { describe, expect, test } from 'bun:test'
import {
    amountForNow,
    daysFor,
    HourMs,
    missingFor,
    nextSlotAt,
    splitHours,
} from '../plan'

const now = 1_800_000_000_000
const sent = (hoursAgo: number, hours: number, games = 0) => ({
    at: now - hoursAgo * HourMs,
    hours,
    games,
})

describe('missingFor', () => {
    test('envia só a diferença até a meta', () => {
        expect(
            missingFor(
                { games: 100, hours: 75 },
                { games: 12, hours: 20 },
                [],
                now,
            ),
        ).toEqual({ games: 88, hours: 55 })
    })

    test('desconta o que foi enviado e ainda não apareceu', () => {
        expect(
            missingFor(
                { games: 30, hours: 20 },
                { games: 10, hours: 5 },
                [sent(30, 10, 5), sent(24 * 4, 8, 9)],
                now,
            ),
        ).toEqual({ games: 15, hours: 5 })
    })

    test('meta zero ou já alcançada não envia nada', () => {
        expect(
            missingFor({ games: 0, hours: 5 }, { games: 3, hours: 9 }, [], now),
        ).toEqual({ games: 0, hours: 0 })
    })
})

describe('tempo livre para enviar', () => {
    test('sem envios, libera as últimas 24 horas', () => {
        expect(amountForNow({ games: 60, hours: 100 }, [], now)).toEqual({
            games: 60,
            hours: 24,
        })
    })

    test('só conta o tempo depois da última sessão de horas', () => {
        const ledger = [sent(30, 20), sent(5, 2), sent(1, 0, 40)]
        expect(amountForNow({ games: 0, hours: 50 }, ledger, now).hours).toBe(5)
    })

    test('sem tempo livre, espera só até a próxima sessão', () => {
        const ledger = [sent(0.5, 24)]
        expect(amountForNow({ games: 0, hours: 50 }, ledger, now).hours).toBe(0)
        expect(nextSlotAt({ games: 0, hours: 50 }, ledger, now)).toBe(
            now + 1.5 * HourMs,
        )
        expect(nextSlotAt({ games: 0, hours: 1 }, ledger, now)).toBe(
            now + 0.5 * HourMs,
        )
    })
})

test('divide as horas em sessões de até 2 horas', () => {
    expect(splitHours(5)).toEqual([2, 2, 1])
    expect(splitHours(1)).toEqual([1])
    expect(splitHours(0)).toEqual([])
})

test('estima os dias', () => {
    expect(daysFor({ games: 100, hours: 0 })).toBe(1)
    expect(daysFor({ games: 0, hours: 5000 })).toBe(209)
})
