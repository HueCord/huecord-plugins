import { describe, expect, test } from 'bun:test'
import { desktopHeaders, heartbeatBody } from '../desktop'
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
