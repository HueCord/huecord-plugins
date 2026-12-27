import { beforeEach, describe, expect, mock, test } from 'bun:test'
import { DefaultSettings } from '../js/shared'
import type { MessageRecord, RawMessage } from '../js/messages'
import type { MessageRow } from '../js/rows'

type Payload = Record<string, any>

const store = new Map<string, MessageRecord>()
const patches = new Map<string, (payload: Payload) => Payload | undefined>()
const dispatched: Payload[] = []
const native: unknown[][] = []

function dispatch(payload: Payload) {
    const next = patches.get(payload.type)?.(payload)
    if (next) dispatched.push(next)
    return next
}

mock.module('@huecord/discord/common/flux', () => ({
    Dispatcher: { dispatch },
}))
mock.module('@huecord/discord/common/tokens', () => ({
    Tokens: {
        default: {
            colors: {},
            internal: { resolveSemanticColor: () => '#f00' },
        },
    },
}))
mock.module('@huecord/discord/flux', () => ({
    onFluxEventDispatched(
        type: string,
        patch: (payload: Payload) => Payload | undefined,
    ) {
        patches.set(type, patch)
        return () => patches.delete(type)
    },
    Stores: {
        AuthenticationStore: { getId: () => 'eu' },
        ThemeStore: { theme: 'dark' },
        MessageStore: {
            getMessage: (_: string, id: string) => store.get(id),
            getMessages: () => ({ _array: [...store.values()] }),
        },
    },
}))
mock.module('@huecord/modules/native', () => ({
    callNativeMethodSync(...call: unknown[]) {
        native.push(call)
        if (String(call[0]).endsWith('.ready')) return true
        throw new Error('sem anexos')
    },
}))
mock.module('react-native', () => ({ processColor: () => 77 }))

const { clearAllLogs, interceptMessages, logCount, removeLog, resetLogs } =
    await import('../js/logger')
const { styleRow } = await import('../js/rows')

const id = '1400000000000000001'
const record = (content: string): MessageRecord => ({
    id,
    channel_id: 'c',
    content,
    state: 'SENT',
    flags: 0,
    author: { id: 'ana' },
    attachments: [],
})
const raw = (content: string): RawMessage => ({
    id,
    channel_id: 'c',
    content,
    author: { id: 'ana' },
    attachments: [],
})

const errors: unknown[] = []

beforeEach(() => {
    resetLogs()
    store.clear()
    patches.clear()
    dispatched.length = 0
    errors.length = 0
    interceptMessages({
        settings: () => DefaultSettings,
        onChange: () => {},
        onError: error => errors.push(error),
    })
})

function draw(message: MessageRecord) {
    const generate = ({ message }: { message: MessageRecord }): MessageRow => ({
        type: 1,
        changeType: 0,
        message: {
            id: message.id,
            content: [{ type: 'text', content: message.content }],
        },
    })
    const row = generate({ message })
    styleRow(row, { message }, generate)
    return {
        row,
        text: row.message!.content!.map(node => node.content).join(''),
    }
}

describe('no chat', () => {
    test('editar mostra o antes, e apagar depois mantém tudo', () => {
        store.set(id, record('antes'))
        dispatch({ type: 'MESSAGE_UPDATE', message: raw('depois') })
        store.set(id, record('depois'))
        expect(draw(record('depois')).text).toMatch(
            /Antes.+antes.+\n.+Editada.+depois/s,
        )

        dispatch({ type: 'MESSAGE_DELETE', id, channelId: 'c' })
        expect(dispatched.at(-1)).toMatchObject({
            type: 'MESSAGE_UPDATE',
            message: { id },
        })
        const { row, text } = draw(record('depois'))
        expect(row.changeType).toBe(2)
        expect(row.message!.textColor).toBe(77)
        expect(text).toMatch(/Antes.+antes.+\n.+Apagada.+Editada.+depois/s)
        expect(errors).toEqual([])
    })

    test('canal fechado: a apagada volta quando o canal abre', () => {
        dispatch({ type: 'MESSAGE_CREATE', message: raw('oi') })
        dispatch({ type: 'MESSAGE_DELETE', id, channelId: 'c' })
        expect(dispatched.at(-1)!.type).toBe('MESSAGE_DELETE')

        const loaded = dispatch({
            type: 'LOAD_MESSAGES_SUCCESS',
            channelId: 'c',
            limit: 50,
            messages: [],
            hasMoreBefore: false,
            hasMoreAfter: false,
        })
        expect(loaded!.messages).toMatchObject([{ id, content: 'oi' }])
    })

    test('apagar várias de uma vez só tira as que não ficaram', () => {
        store.set(id, record('oi'))
        const next = dispatch({
            type: 'MESSAGE_DELETE_BULK',
            ids: [id, '5'],
            channelId: 'c',
        })
        expect(next!.ids).toEqual(['5'])
        expect(
            dispatch({
                type: 'MESSAGE_DELETE_BULK',
                ids: [id],
                channelId: 'c',
            }),
        ).toBeUndefined()
    })

    test('remover o histórico apaga de verdade', () => {
        for (const clear of [() => removeLog(record('oi')), clearAllLogs]) {
            store.set(id, record('oi'))
            dispatch({ type: 'MESSAGE_DELETE', id, channelId: 'c' })
            expect(logCount()).toBe(1)
            clear()
            expect(logCount()).toBe(0)
            expect(dispatched.at(-1)).toMatchObject({
                type: 'MESSAGE_DELETE_BULK',
                ids: [id],
            })
        }
        expect(errors).toEqual([])
    })
})
