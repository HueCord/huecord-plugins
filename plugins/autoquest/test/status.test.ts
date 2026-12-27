import { expect, test } from 'bun:test'
import { EmptyState } from '../controller'
import { autoStatus, waitingText } from '../status'
import type { State } from '../controller'
import type { Quest } from '../quests'

const now = new Date(2026, 11, 26, 14, 0).getTime()
const quest = (id: string, kind: Quest['kind'] = 'video') =>
    ({ id, kind, status: 'todo' }) as Quest
const status = (state: Partial<State>, pc = false) =>
    autoStatus({ ...EmptyState, ...state }, pc, now)

test('explica por que o automático está parado', () => {
    expect(status({})).toContain('Nenhuma missão')
    expect(status({ quests: [quest('a')] })).toContain('até 1 minuto')
    expect(status({ quests: [quest('a', 'console')] })).toContain('console')
    expect(status({ quests: [quest('a')], error: 'x' })).toContain('Parado')
    expect(
        status({
            quests: [quest('a'), quest('b')],
            waiting: { a: now + 5 * 60_000, b: now + 2 * 60_000 },
        }),
    ).toContain('às 14:02')
    expect(status({ pausedUntil: now + 12 * 60 * 60_000 })).toContain(
        'em 27/12 às 02:00',
    )
})

test('o cartão só avisa enquanto está esperando', () => {
    expect(waitingText(now + 60_000, now)).toContain('às 14:01')
    expect(waitingText(now - 1, now)).toBeNull()
    expect(waitingText(undefined, now)).toBeNull()
})
