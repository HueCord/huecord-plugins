import { describe, expect, test } from 'bun:test'
import {
    assetUrl,
    claimBody,
    EnrollLocation,
    enrollBody,
    listQuests,
    rewardText,
    sortQuests,
    taskLabel,
    taskProgress,
} from '../quests'
import type { Quest } from '../quests'

const now = Date.parse('2026-12-17T12:00:00Z')

function raw(id: string, overrides: Record<string, any> = {}) {
    return {
        id,
        preview: false,
        traffic_metadata_sealed: `sealed-${id}`,
        config: {
            starts_at: '2026-12-01T00:00:00Z',
            expires_at: '2026-12-31T00:00:00Z',
            features: [],
            application: { id: '900', name: 'Jogo' },
            messages: { quest_name: `Missão ${id}`, game_title: 'Jogo' },
            colors: { primary: '#111111', secondary: '#222222' },
            assets: { hero: 'hero.png', game_tile_dark: 'tile.png' },
            rewards_config: { rewards: [{ type: 4, orb_quantity: 700 }] },
            task_config_v2: {
                join_operator: 'or',
                tasks: { WATCH_VIDEO: { type: 'WATCH_VIDEO', target: 900 } },
            },
            ...overrides.config,
        },
        user_status: overrides.user_status ?? null,
    }
}

const tasks = (value: Record<string, unknown>, join = 'or') => ({
    config: { task_config_v2: { join_operator: join, tasks: value } },
})

const ids = (data: unknown) => listQuests(data, now).quests.map(q => q.id)

describe('listQuests', () => {
    test('lê a missão com tudo que a tela e o executor precisam', () => {
        const [quest] = listQuests(
            {
                quests: [
                    raw('1', {
                        user_status: {
                            enrolled_at: '2026-12-17T11:00:00Z',
                            progress: { WATCH_VIDEO: { value: 120 } },
                        },
                    }),
                ],
            },
            now,
        ).quests
        expect(quest).toEqual({
            id: '1',
            name: 'Missão 1',
            game: 'Jogo',
            kind: 'video',
            taskType: 'WATCH_VIDEO',
            taskTypes: ['WATCH_VIDEO'],
            target: 900,
            progress: 120,
            status: 'progress',
            expiresAt: Date.parse('2026-12-31T00:00:00Z'),
            enrolledAt: Date.parse('2026-12-17T11:00:00Z'),
            reward: { type: 4, text: '700 Orbs', orbs: 700 },
            trafficMetadataSealed: 'sealed-1',
            applicationId: '900',
            heroUrl: 'https://cdn.discordapp.com/assets/quests/1/hero.png',
            iconUrl: 'https://cdn.discordapp.com/assets/quests/1/tile.png',
            colors: ['#111111', '#222222'],
            platforms: [0],
            claimUntil: null,
        })
    })

    test('mostra só as missões disponíveis para a conta agora', () =>
        expect(
            ids({
                quests: [
                    raw('ok'),
                    raw('resgatada', {
                        user_status: {
                            completed_at: '2026-12-10T00:00:00Z',
                            claimed_at: '2026-12-10T01:00:00Z',
                        },
                    }),
                    raw('velha', {
                        config: { expires_at: '2026-12-01T00:00:00Z' },
                    }),
                    raw('futura', {
                        config: { starts_at: '2027-01-01T00:00:00Z' },
                    }),
                    { ...raw('previa'), preview: true },
                    raw('oculta', { config: { features: [21] } }),
                    raw('excluida'),
                    raw('sem-validade', { config: { expires_at: null } }),
                    { id: 'quebrada' },
                    null,
                ],
                excluded_quests: [{ id: 'excluida' }],
            }),
        ).toEqual(['ok']))

    test('mantém concluídas sem resgate para lembrar do prêmio', () => {
        const [quest] = listQuests(
            {
                quests: [
                    raw('feita', {
                        user_status: {
                            enrolled_at: '2026-12-09T00:00:00Z',
                            completed_at: '2026-12-10T00:00:00Z',
                            progress: { WATCH_VIDEO: { value: 900 } },
                        },
                    }),
                ],
            },
            now,
        ).quests
        expect(quest?.status).toBe('completed')
    })

    test('concluída ainda dá para resgatar depois que a missão acaba', () => {
        const done = {
            enrolled_at: '2026-12-01T00:00:00Z',
            completed_at: '2026-12-02T00:00:00Z',
        }
        const { quests } = listQuests(
            {
                quests: [
                    raw('resgatavel', {
                        config: {
                            expires_at: '2026-12-05T00:00:00Z',
                            rewards_config: {
                                rewards: [{ type: 4, orb_quantity: 700 }],
                                rewards_expire_at: '2027-01-05T00:00:00Z',
                                platforms: [1, 2],
                            },
                        },
                        user_status: done,
                    }),
                    raw('premio-vencido', {
                        config: {
                            expires_at: '2026-12-05T00:00:00Z',
                            rewards_config: {
                                rewards: [{ type: 4 }],
                                rewards_expire_at: '2026-12-10T00:00:00Z',
                            },
                        },
                        user_status: done,
                    }),
                    raw('sem-prazo', {
                        config: { expires_at: '2026-12-05T00:00:00Z' },
                        user_status: done,
                    }),
                ],
            },
            now,
        )
        expect(quests.map(q => q.id)).toEqual(['resgatavel'])
        expect(quests[0]?.status).toBe('completed')
        expect(quests[0]?.platforms).toEqual([1, 2])
        expect(quests[0]?.claimUntil).toBe(Date.parse('2027-01-05T00:00:00Z'))
    })

    test('concluída de PC aparece para resgatar mesmo com PC desligado', () => {
        const list = listQuests(
            {
                quests: [
                    raw('pc', {
                        ...tasks({
                            PLAY_ON_DESKTOP: {
                                type: 'PLAY_ON_DESKTOP',
                                target: 900,
                            },
                        }),
                        user_status: { completed_at: '2026-12-10T00:00:00Z' },
                    }),
                ],
            },
            now,
        )
        expect(list.quests.map(q => q.id)).toEqual(['pc'])
        expect(list.elsewhere).toBe(0)
    })

    test('concluída com tarefa desconhecida ainda dá para resgatar', () => {
        const list = listQuests(
            {
                quests: [
                    raw('conquista', {
                        ...tasks({
                            ACHIEVEMENT_IN_GAME: {
                                type: 'ACHIEVEMENT_IN_GAME',
                                target: 1,
                            },
                        }),
                        user_status: { completed_at: '2026-12-10T00:00:00Z' },
                    }),
                ],
            },
            now,
        )
        expect(list.quests[0]?.status).toBe('completed')
        expect(list.quests[0]?.progress).toBe(list.quests[0]?.target)
    })

    test('resgata como a tela de missões do celular', () => {
        expect(claimBody({ trafficMetadataSealed: 'sealed' }, 2)).toEqual({
            platform: 2,
            location: EnrollLocation,
            metadata_sealed: null,
            traffic_metadata_sealed: 'sealed',
        })
    })

    test('separa para fazer e em andamento', () => {
        const statuses = listQuests(
            {
                quests: [
                    raw('nova'),
                    raw('aceita', {
                        user_status: { enrolled_at: '2026-12-17T10:00:00Z' },
                    }),
                    raw('andando', {
                        user_status: {
                            enrolled_at: '2026-12-17T10:00:00Z',
                            progress: { WATCH_VIDEO: { value: 30 } },
                        },
                    }),
                ],
            },
            now,
        ).quests.map(q => [q.id, q.status])
        expect(statuses).toEqual([
            ['nova', 'todo'],
            ['aceita', 'todo'],
            ['andando', 'progress'],
        ])
    })

    test('no celular mostra só missões de vídeo e conta as de console', () => {
        const list = listQuests(
            {
                quests: [
                    raw('video', tasks({ WATCH_VIDEO: { target: 60 } })),
                    raw(
                        'mobile',
                        tasks({ WATCH_VIDEO_ON_MOBILE: { target: 60 } }),
                    ),
                    raw('xbox', tasks({ PLAY_ON_XBOX: { target: 900 } })),
                    raw('ps', tasks({ PLAY_ON_PLAYSTATION: { target: 900 } })),
                ],
            },
            now,
        )
        expect(list.quests.map(q => [q.id, q.kind, q.taskType])).toEqual([
            ['video', 'video', 'WATCH_VIDEO'],
            ['mobile', 'video', 'WATCH_VIDEO_ON_MOBILE'],
        ])
        expect(list.elsewhere).toBe(2)
    })

    test('concluída de console aparece para resgatar', () => {
        const list = listQuests(
            {
                quests: [
                    raw('xbox', {
                        ...tasks({ PLAY_ON_XBOX: { target: 900 } }),
                        user_status: { completed_at: '2026-12-10T00:00:00Z' },
                    }),
                ],
            },
            now,
        )
        expect(list.quests.map(q => [q.id, q.status])).toEqual([
            ['xbox', 'completed'],
        ])
    })
    test('prefere o vídeo do celular quando a missão aceita os dois', () => {
        const [quest] = listQuests(
            {
                quests: [
                    raw(
                        '1',
                        tasks({
                            WATCH_VIDEO: { target: 60 },
                            WATCH_VIDEO_ON_MOBILE: { target: 45 },
                        }),
                    ),
                ],
            },
            now,
        ).quests
        expect([quest?.taskType, quest?.target]).toEqual([
            'WATCH_VIDEO_ON_MOBILE',
            45,
        ])
        expect(quest?.taskTypes).toEqual([
            'WATCH_VIDEO_ON_MOBILE',
            'WATCH_VIDEO',
        ])
    })

    test('console com Xbox e PlayStation guarda os dois e lê o maior progresso', () => {
        const [quest] = listQuests(
            {
                quests: [
                    raw('1', {
                        ...tasks({
                            PLAY_ON_XBOX: { target: 900 },
                            PLAY_ON_PLAYSTATION: { target: 900 },
                        }),
                        user_status: {
                            enrolled_at: '2026-12-17T10:00:00Z',
                            progress: { PLAY_ON_PLAYSTATION: { value: 300 } },
                        },
                    }),
                ],
            },
            now,
            { experimental: true },
        ).quests
        expect(quest?.taskTypes).toEqual([
            'PLAY_ON_XBOX',
            'PLAY_ON_PLAYSTATION',
        ])
        expect(quest?.progress).toBe(300)
        expect(quest?.status).toBe('progress')
    })

    test('com a opção experimental ligada mostra jogo, transmissão e atividade', () => {
        const list = listQuests(
            {
                quests: [
                    raw('pc', {
                        config: {
                            application: { id: '777', name: 'Jogo' },
                            task_config_v2: {
                                join_operator: 'or',
                                tasks: {
                                    PLAY_ON_DESKTOP: {
                                        target: 900,
                                        applications: [{ id: '555' }],
                                    },
                                },
                            },
                        },
                    }),
                    raw('live', tasks({ STREAM_ON_DESKTOP: { target: 900 } })),
                    raw('atividade', tasks({ PLAY_ACTIVITY: { target: 600 } })),
                    raw(
                        'conquista',
                        tasks({ ACHIEVEMENT_IN_GAME: { target: 1 } }),
                    ),
                ],
            },
            now,
            { experimental: true },
        )
        expect(
            list.quests.map(q => [q.id, q.kind, q.taskType, q.applicationId]),
        ).toEqual([
            ['pc', 'desktop', 'PLAY_ON_DESKTOP', '555'],
            ['live', 'desktop', 'STREAM_ON_DESKTOP', '900'],
            ['atividade', 'desktop', 'PLAY_ACTIVITY', '900'],
        ])
        expect(list.elsewhere).toBe(1)
    })

    test('prefere vídeo a PC mesmo com a opção experimental ligada', () => {
        const [quest] = listQuests(
            {
                quests: [
                    raw(
                        '1',
                        tasks({
                            PLAY_ON_DESKTOP: { target: 900 },
                            WATCH_VIDEO: { target: 60 },
                        }),
                    ),
                ],
            },
            now,
            { experimental: true },
        ).quests
        expect(quest?.kind).toBe('video')
    })

    test('com a opção experimental ligada prefere o PC ao console', () => {
        const both = tasks({
            PLAY_ON_XBOX: { target: 900 },
            PLAY_ON_PLAYSTATION: { target: 900 },
            PLAY_ON_DESKTOP: { target: 900 },
        })
        const [pc] = listQuests({ quests: [raw('1', both)] }, now, {
            experimental: true,
        }).quests
        expect([pc?.kind, pc?.taskType]).toEqual(['desktop', 'PLAY_ON_DESKTOP'])

        const hidden = listQuests({ quests: [raw('1', both)] }, now)
        expect(hidden.quests).toEqual([])
        expect(hidden.elsewhere).toBe(1)
    })

    test('não mistura vídeo com console na mesma missão', () => {
        const [quest] = listQuests(
            {
                quests: [
                    raw(
                        '1',
                        tasks({
                            WATCH_VIDEO: { target: 60 },
                            PLAY_ON_XBOX: { target: 900 },
                        }),
                    ),
                ],
            },
            now,
        ).quests
        expect(quest?.taskTypes).toEqual(['WATCH_VIDEO'])
    })

    test('esconde as que só funcionam no PC ou no jogo e conta quantas são', () => {
        const list = listQuests(
            {
                quests: [
                    raw('video'),
                    raw('pc', tasks({ PLAY_ON_DESKTOP: { target: 900 } })),
                    raw('live', tasks({ STREAM_ON_DESKTOP: { target: 900 } })),
                    raw('atividade', tasks({ PLAY_ACTIVITY: { target: 900 } })),
                    raw(
                        'conquista',
                        tasks({ ACHIEVEMENT_IN_GAME: { target: 1 } }),
                    ),
                    raw(
                        'as-duas',
                        tasks(
                            {
                                WATCH_VIDEO: { target: 60 },
                                PLAY_ON_DESKTOP: { target: 60 },
                            },
                            'and',
                        ),
                    ),
                    raw('pc-expirada', {
                        config: {
                            expires_at: '2026-12-01T00:00:00Z',
                            task_config_v2: {
                                join_operator: 'or',
                                tasks: { PLAY_ON_DESKTOP: { target: 900 } },
                            },
                        },
                    }),
                ],
            },
            now,
        )
        expect(list.quests.map(q => q.id)).toEqual(['video'])
        expect(list.elsewhere).toBe(5)
    })

    test('usa a tarefa possível quando a missão aceita qualquer uma', () => {
        const [quest] = listQuests(
            {
                quests: [
                    raw(
                        '1',
                        tasks({
                            PLAY_ON_DESKTOP: { target: 900 },
                            WATCH_VIDEO: { target: 60 },
                        }),
                    ),
                ],
            },
            now,
        ).quests
        expect(quest?.taskType).toBe('WATCH_VIDEO')
    })

    test('bloqueio de inscrição esconde só as que ainda não foram aceitas', () => {
        const list = listQuests(
            {
                quests: [
                    raw('nova'),
                    raw('aceita', {
                        user_status: { enrolled_at: '2026-12-17T10:00:00Z' },
                    }),
                ],
                quest_enrollment_blocked_until: '2026-12-20T00:00:00Z',
            },
            now,
        )
        expect(list.quests.map(q => q.id)).toEqual(['aceita'])
        expect(list.blockedUntil).toBe(Date.parse('2026-12-20T00:00:00Z'))
    })

    test('ignora bloqueio que já passou', () => {
        const list = listQuests(
            {
                quests: [raw('nova')],
                quest_enrollment_blocked_until: '2026-12-01T00:00:00Z',
            },
            now,
        )
        expect(list.quests.length).toBe(1)
        expect(list.blockedUntil).toBeNull()
    })

    test('limita o progresso ao alvo e ignora valores inválidos', () => {
        const list = listQuests(
            {
                quests: [
                    raw('passou', {
                        user_status: {
                            enrolled_at: '2026-12-17T10:00:00Z',
                            progress: { WATCH_VIDEO: { value: 5000 } },
                        },
                    }),
                    raw('lixo', {
                        user_status: {
                            enrolled_at: '2026-12-17T10:00:00Z',
                            progress: { WATCH_VIDEO: { value: 'abc' } },
                        },
                    }),
                    raw('sem-alvo', tasks({ WATCH_VIDEO: { target: 0 } })),
                ],
            },
            now,
        )
        expect(list.quests.map(q => [q.id, q.progress])).toEqual([
            ['passou', 900],
            ['lixo', 0],
        ])
        expect(list.elsewhere).toBe(0)
    })

    test('aceita resposta vazia ou estranha', () => {
        for (const data of [null, undefined, {}, { quests: 'x' }, 42])
            expect(listQuests(data, now)).toEqual({
                quests: [],
                elsewhere: 0,
                blockedUntil: null,
            })
    })
})

describe('assetUrl', () => {
    test('monta a url do CDN das missões', () => {
        expect(assetUrl('1', 'a.png')).toBe(
            'https://cdn.discordapp.com/assets/quests/1/a.png',
        )
        expect(assetUrl('1', 'quests/1/a.png')).toBe(
            'https://cdn.discordapp.com/quests/1/a.png',
        )
        expect(assetUrl('1', 'https://x.test/a.png')).toBe(
            'https://x.test/a.png',
        )
        expect(assetUrl('1', null)).toBeNull()
    })
})

describe('textos', () => {
    test('descreve o prêmio', () => {
        expect(rewardText({ type: 4, orb_quantity: 700 })).toBe('700 Orbs')
        expect(rewardText({ type: 3, messages: { name: 'Moldura' } })).toBe(
            'Moldura',
        )
        expect(rewardText({ type: 5, quantity: 3 })).toBe('3 dias de Nitro')
        expect(rewardText(null)).toBe('Prêmio desconhecido')
    })

    test('descreve a tarefa', () => {
        expect(taskLabel(['WATCH_VIDEO'], 900)).toBe('Vídeo de 15 minutos')
        expect(taskLabel(['WATCH_VIDEO_ON_MOBILE'], 75)).toBe(
            'Vídeo de 1min 15s',
        )
        expect(taskLabel(['PLAY_ON_XBOX'], 900)).toBe(
            'Jogar no Xbox por 15 minutos',
        )
        expect(taskLabel(['PLAY_ON_PLAYSTATION'], 1800)).toBe(
            'Jogar no PlayStation por 30 minutos',
        )
        expect(taskLabel(['PLAY_ON_XBOX', 'PLAY_ON_PLAYSTATION'], 900)).toBe(
            'Jogar no Xbox ou PlayStation por 15 minutos',
        )
        expect(taskLabel(['PLAY_ON_DESKTOP'], 900)).toBe(
            'Jogar no PC por 15 minutos',
        )
        expect(taskLabel(['STREAM_ON_DESKTOP'], 900)).toBe(
            'Transmitir no PC por 15 minutos',
        )
        expect(taskLabel(['PLAY_ACTIVITY'], 600)).toBe(
            'Atividade no Discord por 10 minutos',
        )
    })
})

describe('sortQuests', () => {
    const q = (id: string, orbs: number, expiresAt: number, left: number) =>
        ({
            id,
            reward: { type: 4, text: '', orbs },
            expiresAt,
            target: 100,
            progress: 100 - left,
        }) as Quest

    const list = [q('a', 100, 30, 50), q('b', 900, 20, 90), q('c', 500, 10, 10)]

    test('ordena por orbs, validade ou rapidez', () => {
        expect(sortQuests(list, 'orbs').map(x => x.id)).toEqual(['b', 'c', 'a'])
        expect(sortQuests(list, 'expiring').map(x => x.id)).toEqual([
            'c',
            'b',
            'a',
        ])
        expect(sortQuests(list, 'fastest').map(x => x.id)).toEqual([
            'c',
            'a',
            'b',
        ])
    })
})

describe('enrollBody', () => {
    test('se inscreve como a tela de missões do celular', () => {
        expect(EnrollLocation).toBe(12)
        expect(enrollBody({ trafficMetadataSealed: 'abc' })).toEqual({
            location: 12,
            metadata_sealed: null,
            traffic_metadata_sealed: 'abc',
        })
    })
})

describe('taskProgress', () => {
    test('lê o progresso devolvido pelo Discord', () => {
        expect(
            taskProgress({ progress: { WATCH_VIDEO: { value: 42 } } }, [
                'WATCH_VIDEO',
            ]),
        ).toEqual({ value: 42, done: false })
        expect(
            taskProgress(
                { completed_at: '2026-12-17T00:00:00Z', progress: {} },
                ['WATCH_VIDEO'],
            ),
        ).toEqual({ value: null, done: true })
        expect(
            taskProgress(
                {
                    progress: {
                        PLAY_ON_XBOX: {
                            value: 900,
                            completed_at: '2026-12-17T00:00:00Z',
                        },
                    },
                },
                ['PLAY_ON_XBOX'],
            ),
        ).toEqual({ value: 900, done: true })
        expect(taskProgress(null, ['WATCH_VIDEO'])).toEqual({
            value: null,
            done: false,
        })
    })

    test('lê o progresso dentro de user_status e o da transmissão', () => {
        expect(
            taskProgress(
                { user_status: { progress: { PLAY_ACTIVITY: { value: 60 } } } },
                ['PLAY_ACTIVITY'],
            ),
        ).toEqual({ value: 60, done: false })
        expect(
            taskProgress({ progress: {}, stream_progress_seconds: 120 }, [
                'STREAM_ON_DESKTOP',
            ]),
        ).toEqual({ value: 120, done: false })
        expect(
            taskProgress({ progress: {}, stream_progress_seconds: 120 }, [
                'PLAY_ON_DESKTOP',
            ]),
        ).toEqual({ value: null, done: false })
    })

    test('usa o maior progresso entre as tarefas aceitas', () => {
        expect(
            taskProgress(
                {
                    progress: {
                        PLAY_ON_XBOX: { value: 10 },
                        PLAY_ON_PLAYSTATION: { value: 300 },
                    },
                },
                ['PLAY_ON_XBOX', 'PLAY_ON_PLAYSTATION'],
            ),
        ).toEqual({ value: 300, done: false })
        expect(
            taskProgress(
                {
                    progress: {
                        PLAY_ON_PLAYSTATION: {
                            value: 900,
                            completed_at: '2026-12-17T00:00:00Z',
                        },
                    },
                },
                ['PLAY_ON_XBOX', 'PLAY_ON_PLAYSTATION'],
            ),
        ).toEqual({ value: 900, done: true })
    })
})
