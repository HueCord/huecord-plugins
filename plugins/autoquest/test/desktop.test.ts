import { describe, expect, test } from 'bun:test'
import { createDesktopApi, desktopHeaders, heartbeatBody } from '../desktop'
import type { Quest } from '../quests'

const quest = (
    taskType: Quest['taskType'],
    applicationId: string | null = '900',
) => ({ id: 'q1', taskType, applicationId }) as Quest

describe('heartbeatBody', () => {
    test('jogar manda o app e o terminal', () =>
        expect(heartbeatBody(quest('PLAY_ON_DESKTOP'), false)).toEqual({
            application_id: '900',
            terminal: false,
        }))

    test('transmitir manda também a stream_key', () =>
        expect(heartbeatBody(quest('STREAM_ON_DESKTOP'), true)).toEqual({
            stream_key: 'guild:0:q1:0',
            application_id: '900',
            terminal: true,
        }))

    test('sem app não manda application_id', () =>
        expect(heartbeatBody(quest('PLAY_ACTIVITY', null), false)).toEqual({
            terminal: false,
        }))
})

describe('desktopHeaders', () => {
    const headers = desktopHeaders('token-x')

    test('autentica com a sessão e se identifica como o app de PC', () => {
        expect(headers.Authorization).toBe('token-x')
        expect(headers['User-Agent']).toContain('Electron/')
        expect(headers['User-Agent']).toContain('discord/')
    })

    test('as super properties são JSON em base64 do cliente de PC', () => {
        const props = JSON.parse(atob(headers['X-Super-Properties']))
        expect(props).toMatchObject({
            os: 'Windows',
            browser: 'Discord Client',
            release_channel: 'stable',
        })
        expect(props.browser_user_agent).toBe(headers['User-Agent'])
    })
})

function fakeFetch(
    reply: () => Promise<{ status: number; text: string }> | never,
) {
    const calls: { url: string; init: RequestInit }[] = []
    const fetch = (async (url: string, init: RequestInit) => {
        calls.push({ url, init })
        const { status, text } = await reply()
        return { status, text: async () => text } as Response
    }) as unknown as typeof globalThis.fetch
    return { fetch, calls }
}

describe('createDesktopApi', () => {
    test('manda o heartbeat como o app de PC', async () => {
        const { fetch, calls } = fakeFetch(async () => ({
            status: 200,
            text: '{"progress":{"PLAY_ON_DESKTOP":{"value":30}}}',
        }))
        const api = createDesktopApi({ token: () => 'tk', fetch })
        const reply = await api.heartbeat(quest('PLAY_ON_DESKTOP'), false)

        expect(reply).toEqual({
            status: 200,
            body: { progress: { PLAY_ON_DESKTOP: { value: 30 } } },
        })
        expect(calls[0]?.url).toBe(
            'https://discord.com/api/v9/quests/q1/heartbeat',
        )
        expect(calls[0]?.init.method).toBe('POST')
        expect(JSON.parse(String(calls[0]?.init.body))).toEqual({
            application_id: '900',
            terminal: false,
        })
        const headers = calls[0]?.init.headers as
            | Record<string, string>
            | undefined
        expect(headers?.Authorization).toBe('tk')
    })

    test('sem sessão não manda nada', async () => {
        const { fetch, calls } = fakeFetch(async () => ({
            status: 200,
            text: '',
        }))
        const api = createDesktopApi({ token: () => '', fetch })
        const reply = await api.heartbeat(quest('PLAY_ON_DESKTOP'), false)
        expect(reply.status).toBe(401)
        expect(calls.length).toBe(0)
    })

    test('resposta que não é JSON vira mensagem', async () => {
        const { fetch } = fakeFetch(async () => ({
            status: 502,
            text: 'Bad gateway',
        }))
        const reply = await createDesktopApi({
            token: () => 'tk',
            fetch,
        }).heartbeat(quest('PLAY_ON_DESKTOP'), false)
        expect(reply).toEqual({
            status: 502,
            body: { message: 'Bad gateway' },
        })
    })

    test('falha de rede vira status 0', async () => {
        const { fetch } = fakeFetch(() => Promise.reject(new Error('offline')))
        const reply = await createDesktopApi({
            token: () => 'tk',
            fetch,
        }).heartbeat(quest('PLAY_ON_DESKTOP'), false)
        expect(reply).toEqual({ status: 0, body: { message: 'offline' } })
    })

    test('desiste de pedido que nunca responde', async () => {
        const fetch = ((_url: string, init: RequestInit) =>
            new Promise((_, reject) =>
                init.signal?.addEventListener('abort', () =>
                    reject(new Error('aborted')),
                ),
            )) as unknown as typeof globalThis.fetch
        const reply = await createDesktopApi({
            token: () => 'tk',
            fetch,
            timeoutMs: 20,
        }).heartbeat(quest('PLAY_ON_DESKTOP'), false)
        expect(reply.status).toBe(0)
    })
})
