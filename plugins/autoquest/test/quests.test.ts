import { describe, expect, test } from 'bun:test'
import {
    enrollBody,
    parseQuests,
    rewardText,
    sortQuests,
    taskLabel,
    taskProgress,
} from '../quests'

const now = Date.parse('2026-12-17T12:00:00Z')

function quest(id: string, overrides: Record<string, any> = {}) {
    return {
        id,
        preview: false,
        traffic_metadata_sealed: `sealed-${id}`,
        config: {
            starts_at: '2026-12-01T00:00:00Z',
            expires_at: '2026-12-31T00:00:00Z',
            features: [],
            application: { id: '900', name: 'Jogo' },
            messages: { quest_name: `Missão ${id}` },
            rewards_config: { rewards: [{ type: 4, orb_quantity: 700 }] },
            task_config_v2: {
                join_operator: 'or',
                tasks: { WATCH_VIDEO: { target: 900 } },
            },
            ...overrides.config,
        },
        user_status: overrides.user_status ?? null,
    }
}

describe('parseQuests', () => {
    test('lê a missão com a tarefa, o prêmio e a inscrição', () => {
        const [q] = parseQuests(
            {
                quests: [
                    quest('1', {
                        user_status: {
                            enrolled_at: '2026-12-17T11:00:00Z',
                            progress: { WATCH_VIDEO: { value: 120 } },
                        },
                    }),
                ],
            },
            now,
        )
        expect(q).toEqual({
            id: '1',
            name: 'Missão 1',
            taskType: 'WATCH_VIDEO',
            target: 900,
            progress: 120,
            applicationId: '900',
            expiresAt: Date.parse('2026-12-31T00:00:00Z'),
            enrolledAt: Date.parse('2026-12-17T11:00:00Z'),
            reward: { type: 4, text: '700 Orbs', orbs: 700 },
            trafficMetadataSealed: 'sealed-1',
        })
    })

    test('descarta concluídas, expiradas, futuras, prévias, ocultas e excluídas', () => {
        const parsed = parseQuests(
            {
                quests: [
                    quest('ok'),
                    quest('feita', {
                        user_status: { completed_at: '2026-12-10T00:00:00Z' },
                    }),
                    quest('velha', {
                        config: { expires_at: '2026-12-01T00:00:00Z' },
                    }),
                    quest('futura', {
                        config: { starts_at: '2027-01-01T00:00:00Z' },
                    }),
                    { ...quest('previa'), preview: true },
                    quest('oculta', { config: { features: [21] } }),
                    quest('excluida'),
                ],
                excluded_quests: [{ id: 'excluida' }],
            },
            now,
        )
        expect(parsed.map(q => q.id)).toEqual(['ok'])
    })

    test('escolhe a tarefa mais rápida de fazer e usa o app dela', () => {
        const [q] = parseQuests(
            {
                quests: [
                    quest('1', {
                        config: {
                            task_config_v2: {
                                join_operator: 'or',
                                tasks: {
                                    STREAM_ON_DESKTOP: { target: 600 },
                                    PLAY_ON_DESKTOP: {
                                        target: 900,
                                        applications: [{ id: '777' }],
                                    },
                                },
                            },
                        },
                    }),
                ],
            },
            now,
        )
        expect(q?.taskType).toBe('PLAY_ON_DESKTOP')
        expect(q?.applicationId).toBe('777')
    })

    test('ignora missões que exigem todas as tarefas ou só tarefas de console', () => {
        const parsed = parseQuests(
            {
                quests: [
                    quest('e', {
                        config: {
                            task_config_v2: {
                                join_operator: 'and',
                                tasks: {
                                    WATCH_VIDEO: { target: 1 },
                                    PLAY_ON_DESKTOP: { target: 1 },
                                },
                            },
                        },
                    }),
                    quest('xbox', {
                        config: {
                            task_config_v2: {
                                join_operator: 'or',
                                tasks: { PLAY_ON_XBOX: { target: 1 } },
                            },
                        },
                    }),
                ],
            },
            now,
        )
        expect(parsed).toEqual([])
    })

    test('aceita resposta vazia ou quebrada', () => {
        expect(parseQuests(null, now)).toEqual([])
        expect(parseQuests({ quests: [{ id: 'x' }] }, now)).toEqual([])
    })
})

describe('rewardText', () => {
    test('descreve cada tipo de prêmio', () => {
        expect(rewardText({ type: 4, orb_quantity: 500 })).toBe('500 Orbs')
        expect(rewardText({ type: 3, messages: { name: 'Decoração X' } })).toBe(
            'Decoração X',
        )
        expect(rewardText({ type: 3 })).toBe('Decoração de avatar')
        expect(rewardText({ type: 5, quantity: 3 })).toBe('3 dias de Nitro')
        expect(rewardText(undefined)).toBe('Prêmio desconhecido')
    })
})

describe('taskLabel', () => {
    test('descreve a tarefa com a duração', () => {
        expect(taskLabel('WATCH_VIDEO', 900)).toBe('Vídeo de 15 minutos')
        expect(taskLabel('PLAY_ON_DESKTOP', 90)).toBe('Jogar por 1min 30s')
        expect(taskLabel('STREAM_ON_DESKTOP', 45)).toBe(
            'Transmitir por 45 segundos',
        )
        expect(taskLabel('ACHIEVEMENT_IN_ACTIVITY', 1)).toBe(
            'Conquista em atividade',
        )
    })
})

describe('sortQuests', () => {
    const base = parseQuests(
        { quests: [quest('a'), quest('b'), quest('c')] },
        now,
    )
    const [a, b, c] = base as [any, any, any]
    const list = [
        { ...a, reward: { ...a.reward, orbs: 100 }, expiresAt: 3, target: 60 },
        { ...b, reward: { ...b.reward, orbs: 900 }, expiresAt: 2, target: 900 },
        {
            ...c,
            reward: { type: 3, text: 'X', orbs: 0 },
            expiresAt: 1,
            target: 300,
        },
    ]

    test('orbs primeiro', () =>
        expect(sortQuests(list, 'orbs').map(q => q.id)).toEqual([
            'b',
            'a',
            'c',
        ]))
    test('as que vencem primeiro', () =>
        expect(sortQuests(list, 'expiring').map(q => q.id)).toEqual([
            'c',
            'b',
            'a',
        ]))
    test('as mais rápidas', () =>
        expect(sortQuests(list, 'fastest').map(q => q.id)).toEqual([
            'a',
            'c',
            'b',
        ]))
    test('não altera a lista original', () => {
        sortQuests(list, 'orbs')
        expect(list.map(q => q.id)).toEqual(['a', 'b', 'c'])
    })
})

describe('enrollBody', () => {
    test('vídeo de celular se inscreve pela tela de missões do celular', () =>
        expect(
            enrollBody({
                taskType: 'WATCH_VIDEO_ON_MOBILE',
                trafficMetadataSealed: 's',
            }),
        ).toEqual({
            location: 12,
            metadata_sealed: null,
            traffic_metadata_sealed: 's',
        }))

    test('as outras pela tela de missões do PC', () =>
        expect(
            enrollBody({
                taskType: 'PLAY_ON_DESKTOP',
                trafficMetadataSealed: null,
            }).location,
        ).toBe(11))
})

describe('taskProgress', () => {
    test('lê o valor e a conclusão da resposta do Discord', () => {
        expect(
            taskProgress(
                { progress: { WATCH_VIDEO: { value: 30 } } },
                'WATCH_VIDEO',
            ),
        ).toEqual({ value: 30, done: false })
        expect(taskProgress({ completed_at: 'x' }, 'WATCH_VIDEO')).toEqual({
            value: null,
            done: true,
        })
        expect(
            taskProgress(
                { progress: { WATCH_VIDEO: { value: 9, completed_at: 'y' } } },
                'WATCH_VIDEO',
            ),
        ).toEqual({
            value: 9,
            done: true,
        })
        expect(taskProgress(null, 'WATCH_VIDEO')).toEqual({
            value: null,
            done: false,
        })
    })
})
