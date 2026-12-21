import { describe, expect, test } from 'bun:test'
import { createCallClock, formatElapsed } from '../clock'

describe('formatElapsed', () => {
    test('zero', () => expect(formatElapsed(0)).toBe('00:00:00'))

    test('segundos, minutos e horas', () => {
        expect(formatElapsed(59_999)).toBe('00:00:59')
        expect(formatElapsed(61_000)).toBe('00:01:01')
        expect(formatElapsed((2 * 3600 + 3 * 60 + 4) * 1000)).toBe('02:03:04')
    })

    test('mais de um dia continua contando horas', () =>
        expect(formatElapsed(101 * 3600 * 1000)).toBe('101:00:00'))

    test('valores inválidos viram zero', () => {
        expect(formatElapsed(-5000)).toBe('00:00:00')
        expect(formatElapsed(Number.NaN)).toBe('00:00:00')
    })
})

describe('createCallClock', () => {
    test('fora de chamada não tem início', () => {
        const clock = createCallClock()
        expect(
            clock.observe({ channelId: null, durationMs: 0, now: 1000 }),
        ).toBe(null)
    })

    test('começa quando conecta', () => {
        const clock = createCallClock()
        expect(
            clock.observe({ channelId: 'a', durationMs: 0, now: 1000 }),
        ).toBe(null)
        expect(
            clock.observe({ channelId: 'a', durationMs: 1, now: 5000 }),
        ).toBe(4999)
        expect(
            clock.observe({ channelId: 'a', durationMs: 900, now: 6000 }),
        ).toBe(4999)
    })

    test('já estava conectado quando abriu usa a duração do Discord', () => {
        const clock = createCallClock()
        expect(
            clock.observe({ channelId: 'a', durationMs: 60_000, now: 100_000 }),
        ).toBe(40_000)
    })

    test('reconexão no mesmo canal não zera', () => {
        const clock = createCallClock()
        clock.observe({ channelId: 'a', durationMs: 60_000, now: 100_000 })
        expect(
            clock.observe({ channelId: 'a', durationMs: 0, now: 110_000 }),
        ).toBe(40_000)
        expect(
            clock.observe({ channelId: 'a', durationMs: 500, now: 111_000 }),
        ).toBe(40_000)
    })

    test('trocar de canal zera', () => {
        const clock = createCallClock()
        clock.observe({ channelId: 'a', durationMs: 60_000, now: 100_000 })
        expect(
            clock.observe({ channelId: 'b', durationMs: 60_000, now: 120_000 }),
        ).toBe(null)
        expect(
            clock.observe({ channelId: 'b', durationMs: 2000, now: 125_000 }),
        ).toBe(123_000)
    })

    test('sair da chamada zera', () => {
        const clock = createCallClock()
        clock.observe({ channelId: 'a', durationMs: 60_000, now: 100_000 })
        expect(
            clock.observe({
                channelId: null,
                durationMs: 60_000,
                now: 120_000,
            }),
        ).toBe(null)
        expect(
            clock.observe({ channelId: 'a', durationMs: 0, now: 130_000 }),
        ).toBe(null)
    })

    test('startedAt devolve o último início', () => {
        const clock = createCallClock()
        clock.observe({ channelId: 'a', durationMs: 1000, now: 3000 })
        expect(clock.startedAt()).toBe(2000)
        clock.reset()
        expect(clock.startedAt()).toBe(null)
    })
})
