import { describe, expect, test } from 'bun:test'
import {
    assetUrl,
    catalogQuests,
    groupCatalog,
    parseStanding,
} from '../catalog'

const now = Date.parse('2026-12-17T12:00:00Z')

function quest(id: string, overrides: Record<string, any> = {}) {
    return {
        id,
        preview: false,
        config: {
            starts_at: '2026-12-01T00:00:00Z',
            expires_at: '2026-12-31T00:00:00Z',
            features: [],
            application: { id: '900', name: 'Jogo' },
            messages: { quest_name: `Missão ${id}`, game_title: 'Jogo X' },
            assets: {
                hero: 'hero.jpg',
                game_tile: 'tile.jpg',
                game_tile_dark: 'tile-dark.jpg',
            },
            colors: { primary: '#E944D4', secondary: '#5318A7' },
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

const statusOf = (data: any) =>
    Object.fromEntries(
        catalogQuests(data, now).entries.map(e => [e.id, e.status]),
    )

describe('assetUrl', () => {
    test('nome de arquivo vira o caminho de assets da missão', () =>
        expect(assetUrl('1', 'hero.jpg')).toBe(
            'https://cdn.discordapp.com/assets/quests/1/hero.jpg',
        ))

    test('caminho completo usa a raiz do CDN', () =>
        expect(assetUrl('1', 'quests/1/hero.png')).toBe(
            'https://cdn.discordapp.com/quests/1/hero.png',
        ))

    test('URL pronta é mantida e vazio não gera nada', () => {
        expect(assetUrl('1', 'https://x.test/a.png')).toBe(
            'https://x.test/a.png',
        )
        expect(assetUrl('1', '')).toBeNull()
        expect(assetUrl('1', undefined)).toBeNull()
    })
})

describe('catalogQuests', () => {
    test('lê nome, jogo, imagens, cores e prêmio', () => {
        const [entry] = catalogQuests({ quests: [quest('1')] }, now).entries
        expect(entry).toMatchObject({
            id: '1',
            name: 'Missão 1',
            game: 'Jogo X',
            status: 'todo',
            reason: null,
            heroUrl: 'https://cdn.discordapp.com/assets/quests/1/hero.jpg',
            iconUrl: 'https://cdn.discordapp.com/assets/quests/1/tile-dark.jpg',
            colors: ['#E944D4', '#5318A7'],
            reward: '700 Orbs',
            expiresAt: Date.parse('2026-12-31T00:00:00Z'),
        })
        expect(entry?.quest?.taskType).toBe('WATCH_VIDEO')
    })

    test('separa cada situação', () =>
        expect(
            statusOf({
                quests: [
                    quest('todo'),
                    quest('going', {
                        user_status: {
                            enrolled_at: '2026-12-17T10:00:00Z',
                            progress: { WATCH_VIDEO: { value: 60 } },
                        },
                    }),
                    quest('done', {
                        user_status: { completed_at: '2026-12-16T00:00:00Z' },
                    }),
                    quest('claimed', {
                        user_status: {
                            completed_at: '2026-12-16T00:00:00Z',
                            claimed_at: '2026-12-16T01:00:00Z',
                        },
                    }),
                    quest('excluded'),
                    quest('expired', {
                        config: { expires_at: '2026-12-10T15:00:00Z' },
                    }),
                    quest('soon', {
                        config: { starts_at: '2026-12-20T15:00:00Z' },
                    }),
                    quest('console', {
                        config: {
                            task_config_v2: {
                                join_operator: 'or',
                                tasks: { PLAY_ON_XBOX: { target: 900 } },
                            },
                        },
                    }),
                    quest('both', {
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
                ],
                excluded_quests: [{ id: 'excluded' }],
            }),
        ).toEqual({
            todo: 'todo',
            going: 'progress',
            done: 'completed',
            claimed: 'claimed',
            excluded: 'unavailable',
            expired: 'unavailable',
            soon: 'unavailable',
            console: 'unavailable',
            both: 'unavailable',
        }))

    test('explica por que a missão está indisponível', () => {
        const reasons = Object.fromEntries(
            catalogQuests(
                {
                    quests: [
                        quest('excluded'),
                        quest('expired', {
                            config: { expires_at: '2026-12-10T15:00:00Z' },
                        }),
                        quest('soon', {
                            config: { starts_at: '2026-12-20T15:00:00Z' },
                        }),
                        quest('console', {
                            config: {
                                task_config_v2: {
                                    tasks: { PLAY_ON_XBOX: { target: 1 } },
                                },
                            },
                        }),
                    ],
                    excluded_quests: [{ id: 'excluded' }],
                },
                now,
            ).entries.map(e => [e.id, e.reason]),
        )
        expect(reasons).toEqual({
            excluded: 'O Discord não liberou esta missão para a sua conta',
            expired: 'Expirou em 10/12',
            soon: 'Começa em 20/12',
            console: 'Só dá para fazer no console ou fora do Discord',
        })
    })

    test('concluída e expirada continua concluída', () =>
        expect(
            statusOf({
                quests: [
                    quest('old', {
                        config: { expires_at: '2026-12-10T15:00:00Z' },
                        user_status: { completed_at: '2026-12-09T00:00:00Z' },
                    }),
                ],
            }),
        ).toEqual({ old: 'completed' }))

    test('esconde prévias e missões ocultas', () =>
        expect(
            statusOf({
                quests: [
                    { ...quest('p'), preview: true },
                    quest('h', { config: { features: [21] } }),
                ],
            }),
        ).toEqual({}))

    test('lê o bloqueio de inscrição só se ainda vale', () => {
        expect(
            catalogQuests(
                {
                    quests: [],
                    quest_enrollment_blocked_until: '2026-12-18T00:00:00Z',
                },
                now,
            ).blockedUntil,
        ).toBe(Date.parse('2026-12-18T00:00:00Z'))
        expect(
            catalogQuests(
                { quest_enrollment_blocked_until: '2026-12-01T00:00:00Z' },
                now,
            ).blockedUntil,
        ).toBeNull()
        expect(catalogQuests(null, now)).toEqual({
            entries: [],
            blockedUntil: null,
        })
    })
})

describe('groupCatalog', () => {
    test('agrupa na ordem da tela e põe a missão rodando em andamento', () => {
        const { entries } = catalogQuests(
            {
                quests: [
                    quest('a'),
                    quest('b', {
                        user_status: { completed_at: '2026-12-16T00:00:00Z' },
                    }),
                    quest('c'),
                    quest('d', {
                        config: { expires_at: '2026-12-10T15:00:00Z' },
                    }),
                ],
            },
            now,
        )
        const groups = groupCatalog(entries, 'c')
        expect(groups.map(g => [g.key, g.entries.map(e => e.id)])).toEqual([
            ['progress', ['c']],
            ['todo', ['a']],
            ['completed', ['b']],
            ['unavailable', ['d']],
        ])
    })

    test('não mostra grupos vazios', () =>
        expect(groupCatalog([], null)).toEqual([]))
})

describe('parseStanding', () => {
    test('conta em dia', () =>
        expect(
            parseStanding(
                { account_standing: { state: 100 }, classifications: [] },
                now,
            ),
        ).toEqual({
            state: 100,
            label: 'Tudo certo',
            blocked: false,
            questSuspendedUntil: null,
        }))

    test('conta em risco ou suspensa bloqueia', () => {
        expect(
            parseStanding({ account_standing: { state: 400 } }, now),
        ).toMatchObject({ label: 'Em risco', blocked: true })
        expect(
            parseStanding({ account_standing: { state: 500 } }, now),
        ).toMatchObject({ label: 'Suspensa', blocked: true })
    })

    test('lê a suspensão de missões com a data em português ou inglês', () => {
        const pt = parseStanding(
            {
                account_standing: { state: 200 },
                classifications: [
                    {
                        actions: [
                            {
                                descriptions: [
                                    'Missões suspensas até 20 de dez. de 2026',
                                ],
                            },
                        ],
                    },
                ],
            },
            now,
        )
        expect(pt.questSuspendedUntil).toBe(Date.UTC(2026, 11, 21, 3))
        const en = parseStanding(
            {
                account_standing: { state: 200 },
                classifications: [
                    {
                        actions: [
                            {
                                descriptions: [
                                    'Quests suspended until Dec 20, 2026',
                                ],
                            },
                        ],
                    },
                ],
            },
            now,
        )
        expect(en.questSuspendedUntil).toBe(Date.UTC(2026, 11, 21, 3))
    })

    test('resposta quebrada não quebra', () =>
        expect(parseStanding(null, now)).toEqual({
            state: null,
            label: null,
            blocked: false,
            questSuspendedUntil: null,
        }))
})
