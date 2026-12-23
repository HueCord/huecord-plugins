import { describe, expect, test } from 'bun:test'
import { questDetails, taskOf } from '../details'
import type { Quest } from '../quests'

const now = new Date(2026, 11, 22, 15).getTime()

const quest = (change: Partial<Quest> = {}) =>
    ({
        kind: 'video',
        taskTypes: ['WATCH_VIDEO'],
        target: 900,
        status: 'todo',
        expiresAt: new Date(2026, 11, 30, 9).getTime(),
        claimUntil: null,
        reward: { type: 4, text: '700 Orbs', orbs: 700 },
        ...change,
    }) as Quest

const values = (q: Quest) =>
    Object.fromEntries(questDetails(q, now).map(d => [d.key, d.value]))

describe('questDetails', () => {
    test('separa missão, tempo, prazo e recompensa', () => {
        expect(questDetails(quest(), now)).toEqual([
            {
                key: 'task',
                icon: 'CirclePlayIcon',
                label: 'Missão',
                value: 'Assistir a um vídeo',
            },
            {
                key: 'time',
                icon: 'ClockIcon',
                label: 'Tempo',
                value: '15 minutos',
            },
            {
                key: 'deadline',
                icon: 'CalendarIcon',
                label: 'Prazo',
                value: 'Até 30/12 · faltam 8 dias',
            },
            {
                key: 'reward',
                icon: 'OrbsIcon',
                label: 'Recompensa',
                value: '700 Orbs',
                highlight: true,
            },
        ])
    })

    test('avisa quando está acabando', () => {
        const until = (day: number) =>
            values(quest({ expiresAt: new Date(2026, 11, day, 23).getTime() }))
                .deadline
        expect(until(22)).toBe('Até 22/12 · acaba hoje')
        expect(until(23)).toBe('Até 23/12 · falta 1 dia')
    })

    test('concluída mostra até quando coletar', () => {
        const done = quest({
            status: 'completed',
            claimUntil: new Date(2027, 0, 5).getTime(),
        })
        expect(values(done)).toEqual({
            task: 'Assistir a um vídeo',
            deadline: 'Até 05/01 · faltam 14 dias',
            reward: '700 Orbs',
        })
        expect(values(quest({ status: 'completed' })).deadline).toBeUndefined()
    })
})

test('taskOf descreve cada tipo', () => {
    const text = (kind: Quest['kind'], ...taskTypes: Quest['taskTypes']) =>
        taskOf({ kind, taskTypes })[1]
    expect(text('desktop', 'PLAY_ON_DESKTOP')).toBe('Jogar no PC')
    expect(text('desktop', 'STREAM_ON_DESKTOP')).toBe(
        'Transmitir um jogo no PC',
    )
    expect(text('desktop', 'PLAY_ACTIVITY')).toBe(
        'Jogar uma atividade do Discord',
    )
    expect(text('console', 'PLAY_ON_XBOX')).toBe('Jogar no Xbox')
    expect(text('console', 'PLAY_ON_XBOX', 'PLAY_ON_PLAYSTATION')).toBe(
        'Jogar no Xbox ou PlayStation',
    )
})
