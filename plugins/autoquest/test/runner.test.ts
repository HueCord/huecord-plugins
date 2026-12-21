import { describe, expect, test } from 'bun:test'
import { Reasons, runQuest } from '../runner'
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

type Handler = (...args: any[]) => Reply | Promise<Reply>
type Kind = keyof QuestApi

function harness(
    handlers: Partial<Record<Kind, Handler>>,
    { abortAfter }: { abortAfter?: number } = {},
) {
    let now = start
    const controller = new AbortController()
    const progress: number[] = []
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
    ) as unknown as QuestApi

    return {
        calls,
        progress,
        of: (kind: Kind) => calls.filter(c => c.kind === kind),
        clock: () => now,
        run: (q: Quest) =>
            runQuest(q, {
                api,
                now: () => now,
                random: () => 0.5,
                sleep: async ms => {
                    now += ms
                },
                signal: controller.signal,
                onProgress: value => progress.push(value),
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
