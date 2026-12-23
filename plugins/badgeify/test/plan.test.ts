import { describe, expect, test } from 'bun:test'
import {
    amountForNow,
    daysFor,
    HourMs,
    missingFor,
    nextSlotAt,
    splitHours,
    usedHours,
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

describe('limite de 20 horas por dia', () => {
    test('conta só as últimas 24 horas', () => {
        expect(usedHours([sent(25, 20), sent(3, 4), sent(1, 2)], now)).toBe(6)
    })

    test('variedade e tempo dividem o mesmo limite', () => {
        const amount = amountForNow({ games: 60, hours: 100 }, [], now)
        expect(amount).toEqual({ games: 60, hours: 19 })
    })

    test('com o limite cheio não envia nada e espera liberar', () => {
        const ledger = [sent(10, 12), sent(2, 8)]
        const queue = { games: 0, hours: 50 }
        expect(amountForNow(queue, ledger, now)).toEqual({ games: 0, hours: 0 })
        expect(nextSlotAt(queue, ledger, now)).toBe(
            now + 14 * HourMs + 5 * 60_000,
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
    expect(daysFor({ games: 0, hours: 300 })).toBe(15)
})
