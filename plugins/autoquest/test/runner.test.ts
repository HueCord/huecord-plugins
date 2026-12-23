import { describe, expect, test } from 'bun:test'
import { Reasons, runQuest } from '../runner'
import type { DesktopApi } from '../desktop'
import type { QuestApi, Reply } from '../discord'
import type { Quest } from '../quests'

const start = 1_000_000_000

function quest(overrides: Partial<Quest> = {}): Quest {
    return {
        id: 'q1',
        name: 'Missão',
        game: 'Jogo',
        kind: 'video',
        taskType: 'WATCH_VIDEO',
        taskTypes: ['WATCH_VIDEO'],
        target: 60,
        progress: 0,
        status: 'todo',
        expiresAt: start + 86_400_000,
        enrolledAt: start,
        reward: { type: 4, text: '700 Orbs', orbs: 700 },
        trafficMetadataSealed: null,
        applicationId: '900',
        heroUrl: null,
        iconUrl: null,
        colors: null,
        ...overrides,
    }
}

const consoleQuest = (overrides: Partial<Quest> = {}) =>
    quest({
        kind: 'console',
        taskType: 'PLAY_ON_XBOX',
        taskTypes: ['PLAY_ON_XBOX'],
        target: 900,
        ...overrides,
    })

const desktopQuest = (overrides: Partial<Quest> = {}) =>
    quest({
        kind: 'desktop',
        taskType: 'PLAY_ON_DESKTOP',
        taskTypes: ['PLAY_ON_DESKTOP'],
        target: 120,
        ...overrides,
    })

type Handler = (...args: any[]) => Reply | Promise<Reply>
type Kind = keyof QuestApi | 'heartbeat' | 'desktopEnroll'

function harness(
    handlers: Partial<Record<Kind, Handler>>,
    { abortAfter }: { abortAfter?: number } = {},
) {
    let now = start
    const controller = new AbortController()
    const progress: number[] = []
    const notes: string[] = []
    const syncs: boolean[] = []
    const calls: { kind: Kind; args: unknown[]; at: number }[] = []
    const fallback: Record<Kind, Handler> = {
        fetchQuests: () => ({ status: 200, body: { quests: [] } }),
        fetchStanding: () => ({ status: 200, body: {} }),
        enroll: () => ({
            status: 200,
            body: { enrolled_at: new Date(now).toISOString() },
        }),
        videoProgress: (_q, t: number) => ({
            status: 200,
            body: { progress: { WATCH_VIDEO: { value: t } } },
        }),
        consoleStart: () => ({ status: 200, body: { started: true } }),
        consoleStop: () => ({ status: 204, body: null }),
        heartbeat: () => ({ status: 200, body: {} }),
        desktopEnroll: () => ({ status: 200, body: {} }),
    }
    const api = Object.fromEntries(
        (Object.keys(fallback) as Kind[]).map(kind => [
            kind,
            async (...args: unknown[]) => {
                calls.push({ kind, args, at: now })
                if (abortAfter !== undefined && calls.length >= abortAfter)
                    controller.abort()
                return (handlers[kind] ?? fallback[kind])(...args)
            },
        ]),
    ) as unknown as QuestApi & {
        heartbeat: DesktopApi['heartbeat']
        desktopEnroll: DesktopApi['enroll']
    }

    return {
        calls,
        progress,
        notes,
        syncs,
        of: (kind: Kind) => calls.filter(c => c.kind === kind),
        clock: () => now,
        run: (q: Quest) =>
            runQuest(q, {
                api,
                desktop: {
                    heartbeat: api.heartbeat,
                    enroll: api.desktopEnroll,
                },
                now: () => now,
                random: () => 0.5,
                sleep: async ms => {
                    now += ms
                },
                signal: controller.signal,
                onProgress: value => progress.push(value),
                onNote: text => notes.push(text),
                onSync: moving => syncs.push(moving),
            }),
    }
}

const progressReply = (type: string, value: number, done = false): Reply => ({
    status: 200,
    body: {
        progress: { [type]: { value } },
        ...(done ? { completed_at: '2026-12-17T00:00:00Z' } : {}),
    },
})

const list = (): Reply => ({ status: 200, body: { quests: [] } })

const completedList = (id: string): Reply => ({
    status: 200,
    body: {
        quests: [{ id, user_status: { completed_at: '2026-12-17T00:00:00Z' } }],
    },
})

describe('vídeo', () => {
    test('assiste no ritmo real e termina quando o Discord confirma', async () => {
        const h = harness({
            videoProgress: (_q, timestamp: number) =>
                progressReply('WATCH_VIDEO', timestamp, timestamp >= 60),
        })
        const result = await h.run(quest())

        expect(result).toEqual({ completed: true, progress: 60, reason: null })
        const sends = h.of('videoProgress')
        for (const send of sends) {
            const timestamp = send.args[1] as number
            expect(timestamp).toBeLessThanOrEqual((send.at - start) / 1000)
        }
        for (let i = 1; i < sends.length; i++)
            expect(sends[i]!.at - sends[i - 1]!.at).toBeGreaterThanOrEqual(
                10_000,
            )
        expect(sends.at(-1)?.args[1]).toBe(60)
        expect(h.of('enroll').length).toBe(0)
    })

    test('se inscreve antes quando ainda não aceitou a missão', async () => {
        const h = harness({
            videoProgress: (_q, t: number) =>
                progressReply('WATCH_VIDEO', t, t >= 60),
        })
        const result = await h.run(quest({ enrolledAt: null }))
        expect(result.completed).toBe(true)
        expect(h.calls[0]?.kind).toBe('enroll')
    })

    test('para quando não consegue se inscrever', async () => {
        const h = harness({
            enroll: () => ({ status: 400, body: { message: 'nope' } }),
        })
        const result = await h.run(quest({ enrolledAt: null }))
        expect(result.completed).toBe(false)
        expect(result.reason).toContain('Não foi possível aceitar a missão')
        expect(h.of('videoProgress').length).toBe(0)
    })

    test('tenta aceitar de novo quando a rede falha ou o Discord manda esperar', async () => {
        const replies: Reply[] = [
            { status: 0, body: { message: 'offline' } },
            { status: 429, body: { retry_after: 90 } },
        ]
        const h = harness({
            enroll: () => replies.shift() ?? { status: 200, body: {} },
            videoProgress: (_q, t: number) =>
                progressReply('WATCH_VIDEO', t, t >= 60),
        })
        const result = await h.run(quest({ enrolledAt: null }))
        expect(result.completed).toBe(true)
        const [, second, third] = h.of('enroll')
        expect(third!.at - second!.at).toBeGreaterThanOrEqual(90_000)
    })

    test('desiste de aceitar depois de três falhas', async () => {
        const h = harness({ enroll: () => ({ status: 503, body: {} }) })
        const result = await h.run(quest({ enrolledAt: null }))
        expect(result.completed).toBe(false)
        expect(result.refused).toBe(false)
        expect(h.of('enroll').length).toBe(3)
        expect(h.of('videoProgress').length).toBe(0)
    })

    test('reenvia o tempo final quando o Discord não marcou no primeiro envio', async () => {
        let finals = 0
        const h = harness({
            videoProgress: (_q, t: number) => {
                if (t >= 60) finals++
                return progressReply('WATCH_VIDEO', t, finals >= 2)
            },
        })
        const result = await h.run(quest())
        expect(result).toEqual({ completed: true, progress: 60, reason: null })
        expect(finals).toBe(2)
        expect(h.of('fetchQuests').length).toBe(0)
    })

    test('continua de onde parou sem pular na frente do tempo real', async () => {
        const h = harness({
            videoProgress: (_q, t: number) =>
                progressReply('WATCH_VIDEO', t, t >= 600),
        })
        await h.run(quest({ target: 600, progress: 300, enrolledAt: 0 }))
        const sends = h.of('videoProgress')
        let previous = { timestamp: 300, at: start }
        for (const send of sends) {
            const timestamp = send.args[1] as number
            expect(timestamp - previous.timestamp).toBeLessThanOrEqual(
                (send.at - previous.at) / 1000,
            )
            previous = { timestamp, at: send.at }
        }
        expect(sends[0]!.args[1] as number).toBeGreaterThan(300)
    })

    test('respeita o retry_after do Discord', async () => {
        let first = true
        const h = harness({
            videoProgress: (_q, t: number) => {
                if (first) {
                    first = false
                    return { status: 429, body: { retry_after: 120 } }
                }
                return progressReply('WATCH_VIDEO', t, t >= 60)
            },
        })
        const result = await h.run(quest())
        const [a, b] = h.of('videoProgress')
        expect(b!.at - a!.at).toBeGreaterThanOrEqual(120_000)
        expect(result.completed).toBe(true)
    })

    test('para na hora com 401 e não faz mais nenhum pedido', async () => {
        const h = harness({
            videoProgress: () => ({ status: 401, body: { code: 0 } }),
        })
        const result = await h.run(quest())
        expect(result.reason).toBe(Reasons.auth)
        expect(h.calls.map(c => c.kind)).toEqual(['videoProgress'])
    })

    test('para na hora com 403', async () => {
        const h = harness({
            videoProgress: () => ({ status: 403, body: {} }),
        })
        expect((await h.run(quest())).reason).toBe(Reasons.auth)
        expect(h.calls.length).toBe(1)
    })

    test('para quando o Discord suspende as missões', async () => {
        const h = harness({
            videoProgress: () => ({ status: 403, body: { code: 260024 } }),
        })
        expect((await h.run(quest())).reason).toBe(Reasons.suspended)
        expect(h.calls.length).toBe(1)
    })

    test('para quando a missão some', async () => {
        const h = harness({
            videoProgress: () => ({ status: 404, body: {} }),
        })
        expect((await h.run(quest())).reason).toBe(Reasons.gone)
    })

    test('desiste depois de vários erros de rede seguidos', async () => {
        const h = harness({
            videoProgress: () => ({ status: 0, body: { message: 'offline' } }),
        })
        const result = await h.run(quest())
        expect(result.completed).toBe(false)
        expect(result.reason).toContain('HTTP 0')
        expect(h.of('videoProgress').length).toBeLessThanOrEqual(6)
    })

    test('desiste quando o progresso para de andar', async () => {
        const h = harness({
            videoProgress: () => progressReply('WATCH_VIDEO', 5),
        })
        const result = await h.run(quest({ target: 6000 }))
        expect(result.reason).toBe(Reasons.stuck)
    })

    test('confere no Discord quando chega no fim sem confirmação', async () => {
        const h = harness({
            videoProgress: (_q, t: number) => progressReply('WATCH_VIDEO', t),
            fetchQuests: () => completedList('q1'),
        })
        const result = await h.run(quest())
        expect(result).toEqual({ completed: true, progress: 60, reason: null })
        expect(h.of('fetchQuests').length).toBe(1)
    })

    test('resposta sem progresso conta o tempo que foi enviado', async () => {
        const h = harness({
            videoProgress: () => ({ status: 200, body: {} }),
            fetchQuests: () => completedList('q1'),
        })
        const result = await h.run(quest())
        expect(result.completed).toBe(true)
        expect(h.progress.length).toBeGreaterThan(1)
        expect(h.of('videoProgress').length).toBeLessThan(10)
    })
    test('confere de novo depois de esperar quando o Discord demora a marcar', async () => {
        let checks = 0
        const h = harness({
            videoProgress: (_q, t: number) => progressReply('WATCH_VIDEO', t),
            fetchQuests: () => {
                checks++
                return checks >= 2 ? completedList('q1') : list()
            },
        })
        const result = await h.run(quest())
        expect(result.completed).toBe(true)
        const [first, second] = h.of('fetchQuests')
        expect(second!.at - first!.at).toBeGreaterThanOrEqual(5_000)
    })

    test('avisa quando o Discord não marca como concluída', async () => {
        const h = harness({
            videoProgress: (_q, t: number) => progressReply('WATCH_VIDEO', t),
        })
        const result = await h.run(quest())
        expect(result.completed).toBe(false)
        expect(result.reason).toBe(Reasons.unconfirmed)
    })

    test('cancelar para sem mandar mais progresso', async () => {
        const h = harness(
            {
                videoProgress: (_q, t: number) =>
                    progressReply('WATCH_VIDEO', t),
            },
            { abortAfter: 2 },
        )
        const result = await h.run(quest({ target: 6000 }))
        expect(result.reason).toBe(Reasons.cancelled)
        expect(h.of('videoProgress').length).toBe(2)
        expect(h.of('fetchQuests').length).toBe(0)
    })

    test('para quando a missão expira', async () => {
        const h = harness({
            videoProgress: (_q, t: number) => progressReply('WATCH_VIDEO', t),
        })
        const result = await h.run(
            quest({ target: 6000, expiresAt: start + 60_000 }),
        )
        expect(result.reason).toBe(Reasons.expired)
    })
})

describe('console', () => {
    const consoleList = (value: number, done = false): Reply => ({
        status: 200,
        body: {
            quests: [
                {
                    id: 'q1',
                    user_status: {
                        progress: { PLAY_ON_XBOX: { value } },
                        ...(done
                            ? { completed_at: '2026-12-17T00:00:00Z' }
                            : {}),
                    },
                },
            ],
        },
    })

    test('começa no console e acompanha até concluir', async () => {
        let value = 0
        const h = harness({
            fetchQuests: () => {
                value += 300
                return consoleList(value, value >= 900)
            },
        })
        const result = await h.run(consoleQuest({ enrolledAt: null }))
        expect(result).toEqual({ completed: true, progress: 900, reason: null })
        expect(h.calls.slice(0, 2).map(c => c.kind)).toEqual([
            'enroll',
            'consoleStart',
        ])
        expect(h.of('videoProgress').length).toBe(0)
        expect(h.of('consoleStop').length).toBe(0)
        expect(h.notes.length).toBeGreaterThan(0)
        const polls = h.of('fetchQuests')
        for (let i = 1; i < polls.length; i++)
            expect(polls[i]!.at - polls[i - 1]!.at).toBeGreaterThanOrEqual(
                60_000,
            )
    })

    test('mostra o aviso do Discord quando não dá para começar', async () => {
        const h = harness({
            consoleStart: () => ({
                status: 200,
                body: {
                    started: false,
                    error_hints_v2: [
                        {
                            type: 'no_game_offline',
                            message: 'Abra o jogo no Xbox',
                        },
                    ],
                },
            }),
        })
        const result = await h.run(consoleQuest())
        expect(result.completed).toBe(false)
        expect(result.reason).toBe('Abra o jogo no Xbox')
        expect(h.of('consoleStop').length).toBe(0)
        expect(h.of('fetchQuests').length).toBe(0)
    })

    test('explica quando o Discord recusa sem dizer o motivo', async () => {
        const h = harness({
            consoleStart: () => ({ status: 200, body: { started: false } }),
        })
        expect((await h.run(consoleQuest())).reason).toContain('Xbox')
    })

    test('cancelar avisa o Discord para parar de contar', async () => {
        const h = harness(
            { fetchQuests: () => consoleList(100) },
            { abortAfter: 3 },
        )
        const result = await h.run(consoleQuest())
        expect(result.reason).toBe(Reasons.cancelled)
        expect(h.of('consoleStop').length).toBe(1)
    })

    test('desiste se o Discord não vê você jogando por muito tempo', async () => {
        const h = harness({ fetchQuests: () => consoleList(0) })
        const result = await h.run(consoleQuest())
        expect(result.reason).toBe(Reasons.consoleIdle)
        expect(h.of('consoleStop').length).toBe(1)
    })

    test('conta o progresso do PlayStation numa missão de Xbox ou PlayStation', async () => {
        let value = 0
        const h = harness({
            fetchQuests: () => {
                value += 450
                return {
                    status: 200,
                    body: {
                        quests: [
                            {
                                id: 'q1',
                                user_status: {
                                    progress: {
                                        PLAY_ON_PLAYSTATION: {
                                            value,
                                            completed_at:
                                                value >= 900 ? 'x' : null,
                                        },
                                    },
                                },
                            },
                        ],
                    },
                }
            },
        })
        const result = await h.run(
            consoleQuest({
                taskTypes: ['PLAY_ON_XBOX', 'PLAY_ON_PLAYSTATION'],
            }),
        )
        expect(result.completed).toBe(true)
        expect(h.progress).toContain(450)
        expect(h.notes[0]).toContain('Xbox ou PlayStation')
    })

    test('cancelar durante a inscrição não começa no console', async () => {
        const h = harness({}, { abortAfter: 1 })
        const result = await h.run(consoleQuest({ enrolledAt: null }))
        expect(result.reason).toBe(Reasons.cancelled)
        expect(h.calls.map(c => c.kind)).toEqual(['enroll'])
    })

    test('401 para tudo sem mais pedidos', async () => {
        const h = harness({
            fetchQuests: () => ({ status: 401, body: {} }),
        })
        const result = await h.run(consoleQuest())
        expect(result.reason).toBe(Reasons.auth)
        expect(h.calls.map(c => c.kind)).toEqual([
            'consoleStart',
            'fetchQuests',
        ])
    })

    test('para quando a missão some da lista', async () => {
        const h = harness({
            fetchQuests: () => ({ status: 200, body: { quests: [] } }),
        })
        expect((await h.run(consoleQuest())).reason).toBe(Reasons.gone)
    })
})

describe('PC', () => {
    const beat = (value: number, done = false): Reply =>
        progressReply('PLAY_ON_DESKTOP', value, done)

    test('manda heartbeat até concluir e fecha com o terminal', async () => {
        let value = 0
        const h = harness({
            heartbeat: (_q, terminal: boolean) => {
                if (terminal) return beat(value)
                value += 30
                return beat(value, value >= 120)
            },
        })
        const result = await h.run(desktopQuest({ enrolledAt: null }))
        expect(result).toEqual({ completed: true, progress: 120, reason: null })
        expect(h.calls[0]?.kind).toBe('enroll')
        const beats = h.of('heartbeat')
        expect(beats.at(-1)?.args[1]).toBe(true)
        for (let i = 1; i < beats.length - 1; i++)
            expect(beats[i]!.at - beats[i - 1]!.at).toBeGreaterThanOrEqual(
                20_000,
            )
        expect(h.of('videoProgress').length).toBe(0)
        expect(h.of('consoleStart').length).toBe(0)
    })

    test('o heartbeat usa o módulo de PC, não o HTTP do app', async () => {
        const h = harness({
            heartbeat: (_q, terminal: boolean) =>
                terminal ? beat(120) : beat(120, true),
        })
        await h.run(desktopQuest())
        expect(h.of('heartbeat').length).toBeGreaterThan(0)
    })

    test('401 para na hora, sem terminal e sem mais pedidos', async () => {
        const h = harness({
            heartbeat: () => ({ status: 401, body: {} }),
        })
        const result = await h.run(desktopQuest())
        expect(result.reason).toBe(Reasons.auth)
        expect(h.calls.map(c => c.kind)).toEqual(['heartbeat'])
    })

    test('desiste quando o progresso não anda e fecha a sessão', async () => {
        const h = harness({ heartbeat: () => beat(10) })
        const result = await h.run(desktopQuest())
        expect(result.reason).toBe(Reasons.stuck)
        expect(h.of('heartbeat').at(-1)?.args[1]).toBe(true)
    })

    test('cancelar manda o terminal para fechar a sessão', async () => {
        let value = 0
        const h = harness(
            {
                heartbeat: () => {
                    value += 10
                    return beat(value)
                },
            },
            { abortAfter: 2 },
        )
        const result = await h.run(desktopQuest())
        expect(result.reason).toBe(Reasons.cancelled)
        expect(h.of('heartbeat').at(-1)?.args[1]).toBe(true)
    })

    test('aceita como PC quando o Discord não deixa aceitar pelo celular', async () => {
        const h = harness({
            enroll: () => ({ status: 404, body: {} }),
            heartbeat: () => beat(120, true),
        })
        const result = await h.run(desktopQuest({ enrolledAt: null }))
        expect(result.completed).toBe(true)
        expect(h.calls.slice(0, 2).map(c => c.kind)).toEqual([
            'enroll',
            'desktopEnroll',
        ])
    })

    test('missão de vídeo nunca é aceita como PC', async () => {
        const h = harness({ enroll: () => ({ status: 404, body: {} }) })
        const result = await h.run(quest({ enrolledAt: null }))
        expect(result.reason).toBe(Reasons.gone)
        expect(h.of('desktopEnroll').length).toBe(0)
    })

    test('troca o formato quando o Discord recusa o primeiro', async () => {
        let value = 0
        const h = harness({
            heartbeat: (_q, _terminal: boolean, shape: number) => {
                if (shape === 0) return { status: 403, body: {} }
                value += 40
                return beat(value, value >= 120)
            },
        })
        const result = await h.run(desktopQuest())
        expect(result.completed).toBe(true)
        expect(h.of('heartbeat').filter(c => c.args[2] === 0).length).toBe(1)
    })

    test('troca o formato quando o progresso nem começa', async () => {
        let value = 0
        const h = harness({
            heartbeat: (_q, terminal: boolean, shape: number) => {
                if (shape === 1 && !terminal) value += 40
                return beat(value, value >= 120)
            },
        })
        const result = await h.run(desktopQuest())
        expect(result.completed).toBe(true)
        const first = h.of('heartbeat').filter(c => c.args[2] === 0)
        expect(first.at(-1)?.args[1]).toBe(true)
        expect(first.length).toBeLessThanOrEqual(5)
    })

    test('não troca o formato depois que o progresso já andou', async () => {
        const h = harness({ heartbeat: () => beat(10) })
        await h.run(desktopQuest())
        expect(h.of('heartbeat').every(c => c.args[2] === 0)).toBe(true)
    })

    test('um 400 no meio não encerra a missão que já andava', async () => {
        let beats = 0
        const h = harness({
            heartbeat: () => {
                beats++
                return beats === 2
                    ? { status: 400, body: {} }
                    : beat(beats * 30, beats >= 4)
            },
        })
        const result = await h.run(desktopQuest())
        expect(result.completed).toBe(true)
        expect(h.of('heartbeat').every(c => c.args[2] === 0)).toBe(true)
    })

    test('recusa nos dois formatos para só esta missão', async () => {
        const h = harness({ heartbeat: () => ({ status: 403, body: {} }) })
        const result = await h.run(desktopQuest())
        expect(result.completed).toBe(false)
        expect(result.reason).toBe(Reasons.heartbeatRefused)
        expect(result.refused).toBe(true)
        expect(h.of('heartbeat').length).toBe(2)
    })

    test('suspensão no heartbeat não tenta outro formato', async () => {
        const h = harness({
            heartbeat: () => ({ status: 403, body: { code: 260024 } }),
        })
        expect((await h.run(desktopQuest())).reason).toBe(Reasons.suspended)
        expect(h.of('heartbeat').length).toBe(1)
    })

    test('sem o módulo de PC não faz nada', async () => {
        const h = harness({})
        const result = await runQuestWithout(desktopQuest(), h)
        expect(result.completed).toBe(false)
        expect(result.reason).toContain('Missões de PC')
    })
})

function runQuestWithout(q: Quest, _h: ReturnType<typeof harness>) {
    return runQuest(q, {
        api: {} as QuestApi,
        now: () => start,
        random: () => 0.5,
        sleep: async () => {},
        signal: new AbortController().signal,
        onProgress: () => {},
        onNote: () => {},
    })
}

describe('estimativa entre as respostas', () => {
    test('vídeo começa subindo e para quando o progresso trava', async () => {
        const h = harness({
            videoProgress: () => progressReply('WATCH_VIDEO', 0),
        })
        await h.run(quest())
        expect(h.syncs[0]).toBe(true)
        expect(h.syncs.at(-1)).toBe(false)
    })

    test('PC sobe depois do primeiro sinal aceito, mesmo sem valor novo', async () => {
        let value = 0
        const h = harness({
            heartbeat: () => {
                const reply = progressReply(
                    'PLAY_ON_DESKTOP',
                    value,
                    value >= 120,
                )
                value += 30
                return reply
            },
        })
        const result = await h.run(desktopQuest())
        expect(result.completed).toBe(true)
        expect(h.syncs[0]).toBe(true)
        expect(h.syncs).not.toContain(false)
    })

    test('console só sobe depois que o Discord vê o jogo', async () => {
        const h = harness({
            fetchQuests: () => ({
                status: 200,
                body: {
                    quests: [
                        {
                            id: 'q1',
                            user_status: {
                                progress: { PLAY_ON_XBOX: { value: 0 } },
                            },
                        },
                    ],
                },
            }),
        })
        await h.run(consoleQuest())
        expect(h.syncs).not.toContain(true)
    })
})
