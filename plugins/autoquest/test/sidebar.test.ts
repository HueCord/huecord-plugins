import { describe, expect, test } from 'bun:test'
import { pendingCount } from '../sidebar'
import type { Quest } from '../quests'

const q = (status: Quest['status']) => ({ status }) as Quest

describe('pendingCount', () => {
    test('conta as missões para fazer e os prêmios para coletar', () => {
        expect(
            pendingCount({
                quests: [q('todo'), q('progress'), q('completed'), q('todo')],
            }),
        ).toBe(4)
        expect(pendingCount({ quests: [] })).toBe(0)
    })
})
