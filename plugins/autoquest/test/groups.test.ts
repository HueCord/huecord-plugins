import { describe, expect, test } from 'bun:test'
import { groupQuests } from '../groups'
import type { Quest } from '../quests'

const q = (id: string, status: Quest['status']) => ({ id, status }) as Quest

describe('groupQuests', () => {
    test('prêmios para coletar primeiro, depois em andamento e para fazer', () =>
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
            ['completed', 'Prêmios para coletar', ['c']],
            ['progress', 'Em andamento', ['b']],
            ['todo', 'Para fazer', ['a', 'd']],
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
