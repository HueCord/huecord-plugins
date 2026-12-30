import { describe, expect, test } from 'bun:test'
import { CommandError, resolveCommand } from '../command'
import { createSender, outcomeOf } from '../sender'
import type { RawCommand } from '../command'
import type { Reply } from '../sender'

const base = { application_id: '7', version: '3', type: 1 }
const commands: RawCommand[] = [
    { ...base, id: '1', name: 'bump' },
    {
        ...base,
        id: '2',
        name: 'falar',
        name_default: 'say',
        options: [
            { type: 3, name: 'texto', required: true },
            { type: 5, name: 'oculto' },
            { type: 7, name: 'canal' },
        ],
    },
    {
        ...base,
        id: '3',
        name: 'config',
        options: [
            {
                type: 2,
                name: 'chat',
                options: [
                    {
                        type: 1,
                        name: 'limite',
                        options: [{ type: 4, name: 'valor', required: true }],
                    },
                ],
            },
        ],
    },
    {
        ...base,
        id: '4',
        name: 'cor',
        options: [
            {
                type: 3,
                name: 'nome',
                choices: [{ name: 'Azul', value: 'blue' }],
            },
        ],
    },
]

const problemOf = (text: string) => {
    try {
        resolveCommand(commands, text)
    } catch (error) {
        return error instanceof CommandError ? error.message : error
    }
    return null
}

describe('resolveCommand', () => {
    test('finds plain commands', () => {
        expect(resolveCommand(commands, '/bump')).toMatchObject({
            command: { id: '1' },
            options: [],
        })
        expect(resolveCommand(commands, '/nada')).toBeNull()
    })

    test('reads named options, keeping spaces and colons in the text', () => {
        expect(
            resolveCommand(
                commands,
                '/say texto:olá: mundo https://a.b oculto:sim canal:<#123456789012345678>',
            )?.options,
        ).toEqual([
            { type: 3, name: 'texto', value: 'olá: mundo https://a.b' },
            { type: 5, name: 'oculto', value: true },
            { type: 7, name: 'canal', value: '123456789012345678' },
        ])
    })

    test('walks through groups and choices', () => {
        expect(
            resolveCommand(commands, '/config chat limite valor:12')?.options,
        ).toEqual([
            {
                type: 2,
                name: 'chat',
                options: [
                    {
                        type: 1,
                        name: 'limite',
                        options: [{ type: 4, name: 'valor', value: 12 }],
                    },
                ],
            },
        ])
        expect(resolveCommand(commands, '/cor azul')?.options).toEqual([
            { type: 3, name: 'nome', value: 'blue' },
        ])
    })

    test('explains mistakes', () => {
        expect(problemOf('/falar')).toContain('falta a opção "texto"')
        expect(problemOf('/falar oi')).toContain('nome:valor')
        expect(problemOf('/config')).toContain('chat')
        expect(problemOf('/config chat limite valor:x')).toContain('número')
        expect(problemOf('/cor nome:verde')).toContain('escolha')
    })
})

function setup(replies: Record<string, Reply>, sessionId: string | null = 's') {
    const calls: { path: string; body: any }[] = []
    const sender = createSender({
        request: async (_, path, body) => {
            calls.push({ path, body })
            return replies[path] ?? { status: 404, body: null }
        },
        sessionId: () => sessionId,
        now: () => 1_800_000_000_000,
    })
    return { sender, calls }
}

const target = { channelId: '5', guildId: '9', text: 'oi' }
const guildIndex = '/guilds/9/application-command-index'
const userIndex = '/users/@me/application-command-index'
const index = (list: RawCommand[]): Reply => ({
    status: 200,
    body: { application_commands: list },
})

describe('sender', () => {
    test('sends a message', async () => {
        const { sender, calls } = setup({
            '/channels/5/messages': { status: 200, body: {} },
        })
        expect(await sender.send(target)).toEqual({ kind: 'sent' })
        expect(calls[0]!.body).toMatchObject({ content: 'oi', tts: false })
        expect(calls[0]!.body.nonce).toMatch(/^\d{17,20}$/)
    })

    test('sends a command and reuses the list', async () => {
        const { sender, calls } = setup({
            [guildIndex]: index(commands),
            '/interactions': { status: 204, body: null },
        })
        const command = { ...target, text: '/bump' }
        expect(await sender.send(command)).toEqual({ kind: 'sent' })
        await sender.send(command)
        expect(calls.map(({ path }) => path)).toEqual([
            guildIndex,
            '/interactions',
            '/interactions',
        ])
        expect(calls[1]!.body).toMatchObject({
            type: 2,
            application_id: '7',
            guild_id: '9',
            channel_id: '5',
            session_id: 's',
            data: { id: '1', name: 'bump', version: '3' },
        })
    })

    test('looks for apps installed in the account too', async () => {
        const { sender } = setup({
            [guildIndex]: index([]),
            [userIndex]: index(commands),
            '/interactions': { status: 204, body: null },
        })
        expect(await sender.send({ ...target, text: '/bump' })).toEqual({
            kind: 'sent',
        })
    })

    test('stops on unknown commands and waits without a session', async () => {
        const { sender } = setup({
            [guildIndex]: index([]),
            [userIndex]: index([]),
        })
        expect((await sender.send({ ...target, text: '/x' })).kind).toBe(
            'refused',
        )
        expect(
            await setup({}, null).sender.send({ ...target, text: '/x' }),
        ).toEqual({ kind: 'offline' })
    })
})

test('outcomeOf separates what stops from what waits', () => {
    const kind = (status: number, body: any = {}) =>
        outcomeOf({ status, body }).kind
    expect(kind(0)).toBe('offline')
    expect(kind(502)).toBe('offline')
    expect(kind(429)).toBe('wait')
    expect(kind(403, { code: 50013 })).toBe('refused')
    expect(kind(400, { captcha_key: ['x'] })).toBe('refused')
    expect(kind(400, { code: 50035 })).toBe('failed')
    expect(outcomeOf({ status: 429, body: { retry_after: 10 } })).toEqual({
        kind: 'wait',
        ms: 11_000,
    })
})
