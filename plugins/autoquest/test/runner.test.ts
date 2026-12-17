import { describe, expect, test } from 'bun:test'
import { runQuest } from '../runner'
import type { Quest } from '../quests'
import type { QuestApi, Reply } from '../runner'

const start = 1_000_000

function quest(overrides: Partial<Quest> = {}): Quest {
    return {
        id: 'q1',
        name: 'Missão',
        taskType: 'WATCH_VIDEO',
        target: 60,
        progress: 0,
        applicationId: '900',
        expiresAt: start + 3_600_000,
        enrolledAt: start,
        reward: { type: 4, text: '700 Orbs', orbs: 700 },
        trafficMetadataSealed: null,
        ...overrides,
    }
}

function harness(
    api: Partial<QuestApi>,
    { abortAt }: { abortAt?: number } = {},
) {
    let now = start
    const controller = new AbortController()
    const progress: number[] = []
    const calls: { kind: string; args: unknown[]; at: number }[] = []
    const track =
        (kind: string, fn: (...args: any[]) => Promise<Reply>) =>
        (...args: any[]) => {
            calls.push({ kind, args, at: now })
            return fn(...args)
        }

    const full: QuestApi = {
        enroll: track(
            'enroll',
            api.enroll ??
                (async () => ({
                    status: 200,
                    body: { enrolled_at: new Date(now).toISOString() },
                })),
        ),
        videoProgress: track(
            'video',
            api.videoProgress ?? (async () => ({ status: 200, body: {} })),
        ),
        heartbeat: track(
            'heartbeat',
            api.heartbeat ?? (async () => ({ status: 200, body: {} })),
        ),
        fetchQuests: track(
            'fetch',
            api.fetchQuests ??
                (async () => ({ status: 200, body: { quests: [] } })),
        ),
        achievement: api.achievement ?? (async () => ({ ok: true })),
    }

    const ctx = {
        api: full,
        now: () => now,
        random: () => 0.5,
        signal: controller.signal,
        onProgress: (value: number) => progress.push(value),
        sleep: async (ms: number) => {
            now += ms
            if (abortAt !== undefined && now >= abortAt) controller.abort()
        },
    }
    return { ctx, calls, progress, now: () => now }
}

describe('vídeo', () => {
    test('envia o tempo do vídeo sem passar de 10 s à frente do tempo real e conclui', async () => {
        let server = 0
        const h = harness({
            videoProgress: async (_q, timestamp: number) => {
                server = timestamp
                return {
                    status: 200,
                    body:
                        timestamp >= 60
                            ? { completed_at: 'x' }
                            : {
                                  progress: {
                                      WATCH_VIDEO: { value: timestamp },
                                  },
                              },
                }
            },
        })
        const result = await runQuest(quest(), h.ctx)

        expect(result).toEqual({ completed: true, progress: 60, reason: null })
        const videoCalls = h.calls.filter(c => c.kind === 'video')
        for (const call of videoCalls)
            expect(call.args[1] as number).toBeLessThanOrEqual(
                (call.at - start) / 1000 + 10,
            )
        expect(server).toBe(60)
        expect(h.progress.at(-1)).toBe(60)
    })

    test('se inscreve antes quando ainda não está inscrito', async () => {
        const h = harness({
            videoProgress: async () => ({
                status: 200,
                body: { completed_at: 'x' },
            }),
        })
        await runQuest(quest({ enrolledAt: null }), h.ctx)
        expect(h.calls[0]?.kind).toBe('enroll')
    })

    test('para quando o Discord suspende as missões da conta', async () => {
        const h = harness({
            videoProgress: async () => ({
                status: 403,
                body: { code: 260024 },
            }),
        })
        const result = await runQuest(quest(), h.ctx)
        expect(result.completed).toBe(false)
        expect(result.reason).toContain('suspendeu')
    })

    test('para quando a missão expira ou some', async () => {
        const h = harness({
            videoProgress: async () => ({ status: 404, body: {} }),
        })
        expect((await runQuest(quest(), h.ctx)).reason).toContain(
            'indisponível',
        )
    })

    test('espera o retry_after quando o Discord pede calma', async () => {
        let first = true
        const h = harness({
            videoProgress: async () => {
                if (first) {
                    first = false
                    return { status: 429, body: { retry_after: 30 } }
                }
                return { status: 200, body: { completed_at: 'x' } }
            },
        })
        expect((await runQuest(quest(), h.ctx)).completed).toBe(true)
        const [a, b] = h.calls.filter(c => c.kind === 'video')
        expect(b!.at - a!.at).toBeGreaterThanOrEqual(30_000)
    })
})

describe('heartbeat', () => {
    test('manda heartbeats até completar e fecha com um terminal', async () => {
        let value = 0
        const h = harness({
            heartbeat: async (_q, terminal: boolean) => {
                if (!terminal) value += 30
                return {
                    status: 200,
                    body: { progress: { PLAY_ON_DESKTOP: { value } } },
                }
            },
        })
        const result = await runQuest(
            quest({ taskType: 'PLAY_ON_DESKTOP', target: 90 }),
            h.ctx,
        )

        expect(result.completed).toBe(true)
        const beats = h.calls
            .filter(c => c.kind === 'heartbeat')
            .map(c => c.args[1])
        expect(beats).toEqual([false, false, false, true])
    })

    test('cancelar no meio manda o heartbeat terminal', async () => {
        const h = harness(
            {
                heartbeat: async () => ({
                    status: 200,
                    body: { progress: { PLAY_ON_DESKTOP: { value: 1 } } },
                }),
            },
            { abortAt: start + 60_000 },
        )
        const result = await runQuest(
            quest({ taskType: 'PLAY_ON_DESKTOP', target: 900 }),
            h.ctx,
        )
        expect(result).toMatchObject({
            completed: false,
            reason: 'Você cancelou a missão',
        })
        expect(
            h.calls.filter(c => c.kind === 'heartbeat').at(-1)?.args[1],
        ).toBe(true)
    })

    test('desiste quando o progresso para de andar', async () => {
        const h = harness({
            heartbeat: async () => ({
                status: 200,
                body: { progress: { PLAY_ON_DESKTOP: { value: 5 } } },
            }),
        })
        const result = await runQuest(
            quest({ taskType: 'PLAY_ON_DESKTOP', target: 900, progress: 5 }),
            h.ctx,
        )
        expect(result.reason).toContain('parou de avançar')
    })
})

describe('conquista', () => {
    test('roda a conquista e confirma a conclusão com o Discord', async () => {
        const h = harness({
            fetchQuests: async () => ({
                status: 200,
                body: {
                    quests: [{ id: 'q1', user_status: { completed_at: 'x' } }],
                },
            }),
        })
        const result = await runQuest(
            quest({ taskType: 'ACHIEVEMENT_IN_ACTIVITY', target: 1 }),
            h.ctx,
        )
        expect(result).toEqual({ completed: true, progress: 1, reason: null })
    })

    test('repassa o motivo quando a conquista falha', async () => {
        const h = harness({
            achievement: async () => ({
                ok: false,
                reason: 'a Atividade recusou',
            }),
        })
        const result = await runQuest(
            quest({ taskType: 'ACHIEVEMENT_IN_ACTIVITY', target: 1 }),
            h.ctx,
        )
        expect(result).toMatchObject({
            completed: false,
            reason: 'a Atividade recusou',
        })
    })
})
