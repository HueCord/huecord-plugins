import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { createQuestApi } from '../discord'
import type { NativeHttp } from '../discord'
import type { Quest } from '../quests'

const limited = { failImmediatelyWhenRateLimited: true }
const quest = { id: '77', trafficMetadataSealed: 'sealed' } as Quest

function fakeHttp(reply: () => Promise<{ status: number; body: any }>) {
    const calls: { method: string; options: any }[] = []
    const http: NativeHttp = {
        get: options => (calls.push({ method: 'get', options }), reply()),
        post: options => (calls.push({ method: 'post', options }), reply()),
    }
    return { http, calls }
}

const ok = async () => ({ status: 200, body: { ok: true } })
const realFetch = globalThis.fetch
let fetchCalls = 0

beforeEach(() => {
    fetchCalls = 0
    globalThis.fetch = (async () => {
        fetchCalls++
        throw new Error('fetch não pode ser usado')
    }) as unknown as typeof fetch
})

afterEach(() => {
    globalThis.fetch = realFetch
})

describe('createQuestApi', () => {
    test('resgata o prêmio e busca o código pelo HTTP do Discord', async () => {
        const { http, calls } = fakeHttp(ok)
        const api = createQuestApi(() => http)

        await api.claimReward(quest, 1)
        await api.fetchRewardCode(quest)

        expect(calls).toEqual([
            {
                method: 'post',
                options: {
                    url: '/quests/77/claim-reward',
                    ...limited,
                    interceptResponse: expect.any(Function),
                    body: {
                        platform: 1,
                        location: 12,
                        metadata_sealed: null,
                        traffic_metadata_sealed: 'sealed',
                    },
                },
            },
            {
                method: 'get',
                options: { url: '/quests/77/reward-code', ...limited },
            },
        ])
        expect(fetchCalls).toBe(0)
    })

    test('só entrega ao AutoQuest o captcha da própria coleta', async () => {
        const handled: any[] = []
        const answers: boolean[] = []
        const { http, calls } = fakeHttp(ok)
        const api = createQuestApi(() => http, undefined, {
            handle: body => {
                handled.push(body)
                return true
            },
        })
        await api.claimReward(quest, 1)
        const { interceptResponse } = calls[0]!.options
        const noop = () => {}
        answers.push(interceptResponse({ body: { ok: true } }, noop, noop))
        answers.push(interceptResponse({ body: undefined }, noop, noop))
        answers.push(
            interceptResponse({ body: { captcha_key: ['x'] } }, noop, noop),
        )
        expect(answers).toEqual([false, false, true])
        expect(handled).toEqual([{ captcha_key: ['x'] }])
    })

    test('captcha fechado vira uma resposta própria', async () => {
        const http: NativeHttp = {
            get: ok,
            post: options =>
                new Promise((_, reject) => {
                    options.interceptResponse?.(
                        { body: { captcha_key: ['x'] } },
                        () => {},
                        reject,
                    )
                }),
        }
        const api = createQuestApi(() => http, undefined, {
            handle: (_body, _retry, cancel) => {
                cancel(new Error('fechou'))
                return true
            },
        })
        expect(await api.claimReward(quest, 1)).toEqual({
            status: 0,
            body: { captcha_unfinished: true },
        })
    })

    test('usa só o HTTP do próprio Discord, nas rotas certas', async () => {
        const { http, calls } = fakeHttp(ok)
        const api = createQuestApi(() => http)

        await api.fetchQuests()
        await api.fetchStanding()
        await api.enroll(quest)
        await api.videoProgress(quest, 42)
        await api.consoleStart(quest)
        await api.consoleStop(quest)

        expect(calls).toEqual([
            { method: 'get', options: { url: '/quests/@me', ...limited } },
            { method: 'get', options: { url: '/safety-hub/@me', ...limited } },
            {
                method: 'post',
                options: {
                    url: '/quests/77/enroll',
                    ...limited,
                    body: {
                        location: 12,
                        metadata_sealed: null,
                        traffic_metadata_sealed: 'sealed',
                    },
                },
            },
            {
                method: 'post',
                options: {
                    url: '/quests/77/video-progress',
                    ...limited,
                    body: { timestamp: 42 },
                },
            },
            {
                method: 'post',
                options: { url: '/quests/77/console/start', ...limited },
            },
            {
                method: 'post',
                options: { url: '/quests/77/console/stop', ...limited },
            },
        ])
        expect(fetchCalls).toBe(0)
    })

    test('nunca manda cabeçalhos próprios nem token', async () => {
        const { http, calls } = fakeHttp(ok)
        const api = createQuestApi(() => http)
        await api.fetchQuests()
        await api.videoProgress(quest, 1)
        for (const { options } of calls) {
            expect(options.headers).toBeUndefined()
            expect(JSON.stringify(options)).not.toMatch(/authorization/i)
        }
    })

    test('devolve a resposta do Discord', async () => {
        const { http } = fakeHttp(async () => ({
            status: 200,
            body: { quests: [] },
        }))
        expect(await createQuestApi(() => http).fetchQuests()).toEqual({
            status: 200,
            body: { quests: [] },
        })
    })

    test('transforma erro HTTP em resposta', async () => {
        const { http } = fakeHttp(() =>
            Promise.reject({ status: 429, body: { retry_after: 3 } }),
        )
        expect(await createQuestApi(() => http).fetchQuests()).toEqual({
            status: 429,
            body: { retry_after: 3 },
        })
    })

    test('transforma falha de rede em status 0', async () => {
        const { http } = fakeHttp(() => Promise.reject(new Error('offline')))
        expect(await createQuestApi(() => http).enroll(quest)).toEqual({
            status: 0,
            body: { message: 'offline' },
        })
    })

    test('desiste de pedido que nunca responde', async () => {
        const { http } = fakeHttp(() => new Promise(() => {}))
        const reply = await createQuestApi(() => http, 20).fetchQuests()
        expect(reply.status).toBe(0)
        expect(reply.body.message).toContain('demorou')
    })

    test('não quebra quando o módulo HTTP some', async () => {
        const api = createQuestApi(() => {
            throw new Error('Módulo HTTP do Discord não encontrado')
        })
        expect(await api.fetchQuests()).toEqual({
            status: 0,
            body: { message: 'Módulo HTTP do Discord não encontrado' },
        })
        expect(fetchCalls).toBe(0)
    })
})
