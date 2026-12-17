import { describe, expect, test } from 'bun:test'
import { groupQuests } from '../groups'
import type { Quest } from '../quests'

const q = (id: string, status: Quest['status']) => ({ id, status }) as Quest

describe('groupQuests', () => {
    test('separa em andamento, para fazer e concluídas', () =>
        expect(
            groupQuests(
                [
                    q('a', 'todo'),
                    q('b', 'progress'),
                    q('c', 'completed'),
                    q('d', 'todo'),
                ],
                null,
            ).map(g => [g.key, g.title, g.quests.map(x => x.id)]),
        ).toEqual([
            ['progress', 'Em andamento', ['b']],
            ['todo', 'Para fazer', ['a', 'd']],
            ['completed', 'Concluídas', ['c']],
        ]))

    test('a missão rodando vai para em andamento', () =>
        expect(
            groupQuests([q('a', 'todo'), q('b', 'todo')], 'b').map(g => [
                g.key,
                g.quests.map(x => x.id),
            ]),
        ).toEqual([
            ['progress', ['b']],
            ['todo', ['a']],
        ]))

    test('não mostra grupo vazio', () =>
        expect(groupQuests([], null)).toEqual([]))
})
