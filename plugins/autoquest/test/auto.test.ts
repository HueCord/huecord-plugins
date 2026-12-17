import { describe, expect, test } from 'bun:test'
import { pickNext } from '../auto'
import type { Quest } from '../quests'

const q = (id: string, orbs: number, expiresAt: number) =>
    ({
        id,
        reward: { type: 4, text: '', orbs },
        expiresAt,
        target: 60,
        progress: 0,
    }) as Quest

describe('pickNext', () => {
    const quests = [q('a', 100, 30), q('b', 900, 20), q('c', 500, 10)]

    test('segue a ordem escolhida', () => {
        expect(pickNext(quests, 'orbs', new Map(), 0)?.id).toBe('b')
        expect(pickNext(quests, 'expiring', new Map(), 0)?.id).toBe('c')
    })

    test('pula as que falharam há pouco', () =>
        expect(pickNext(quests, 'orbs', new Map([['b', 100]]), 50)?.id).toBe(
            'c',
        ))

    test('volta a tentar depois da pausa', () =>
        expect(pickNext(quests, 'orbs', new Map([['b', 100]]), 100)?.id).toBe(
            'b',
        ))

    test('sem missões não escolhe nada', () =>
        expect(pickNext([], 'orbs', new Map(), 0)).toBeUndefined())
})
