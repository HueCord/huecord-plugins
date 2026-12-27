import { Dispatcher } from '@huecord/discord/common/flux'
import { onFluxEventDispatched, Stores } from '@huecord/discord/flux'
import { createHistory } from './history'
import { setDimmed } from './native'
import type { DiscordModules } from '@huecord/discord/types'
import type { ChannelChanges, Page, SavedHistory } from './history'
import type { MessageRecord, RawMessage } from './messages'
import type { Settings } from './shared'

interface CreatePayload {
    message?: RawMessage
    optimistic?: boolean
}

interface DeletePayload {
    id: string
    channelId: string
    guildId?: string
}

interface BulkDeletePayload {
    ids: string[]
    channelId: string
    guildId?: string
}

interface UpdatePayload {
    message?: Partial<RawMessage> & { id: string; channel_id: string }
}

interface PagePayload extends Omit<Page, 'complete' | 'requestedAt'> {
    limit?: number
    jump?: unknown
    forICYMI?: boolean
    requestStartTime?: number
}

interface SyncPayload {
    changesByChannelId?: Record<string, ChannelChanges>
}

interface Options {
    settings(): Settings
    onChange(): void
    onError(error: unknown): void
}

type MessageStore = DiscordModules.Flux.Store<{
    getMessage(channelId: string, messageId: string): MessageRecord | undefined
    getMessages(channelId: string): { _array?: MessageRecord[] } | undefined
}>

type AuthenticationStore = DiscordModules.Flux.Store<{ getId(): string }>

const changed = new Set<string>()
const bypassed = new Set<string>()

let settings: () => Settings
let onChange: () => void = () => {}

const history = createHistory({
    settings: () => settings(),
    selfId: () => (Stores.AuthenticationStore as AuthenticationStore).getId(),
    onChange: () => onChange(),
    onMark: id => changed.add(id),
})

const recordOf = (channelId: string, id: string) =>
    (Stores.MessageStore as MessageStore).getMessage(channelId, id)

const recordsOf = (channelId: string) =>
    (Stores.MessageStore as MessageStore).getMessages(channelId)?._array ?? []

export const getLog = history.get
export const logCount = history.size
export const takeChanged = (id: string) => changed.delete(id)
export const saveHistory = history.save
export const restoreHistory = (saved: Partial<SavedHistory> | undefined) =>
    history.restore(saved)

const rerender = (channelId: string, id: string, guildId?: string) => ({
    type: 'MESSAGE_UPDATE',
    guildId,
    message: { id, channel_id: channelId },
})

function rerenderLater(channelId: string, ids: string[], guildId?: string) {
    const shown = ids.filter(id => recordOf(channelId, id))
    if (!shown.length) return
    void Promise.resolve().then(() => {
        for (const id of shown)
            Dispatcher.dispatch(rerender(channelId, id, guildId))
    })
}

function bypassing(ids: string[], action: () => void) {
    for (const id of ids) bypassed.add(id)
    try {
        action()
    } finally {
        for (const id of ids) bypassed.delete(id)
    }
}

export function toggleHighlight(record: MessageRecord, guildId?: string) {
    if (history.toggleHighlight(record.id))
        Dispatcher.dispatch(rerender(record.channel_id, record.id, guildId))
}

function removeLogs(channelId: string, ids: string[], guildId?: string) {
    const deleted: string[] = []

    bypassing(ids, () => {
        for (const id of ids) {
            const log = history.remove(id)
            if (!log) continue
            if (log.deleted) deleted.push(id)

            const record = recordOf(channelId, id)
            if (!record) continue
            setDimmed([id, ...record.attachments.map(({ id }) => id)], false)
            if (log.deleted) continue

            const removed = new Set(log.removedAttachments.map(({ id }) => id))
            Dispatcher.dispatch({
                type: 'MESSAGE_UPDATE',
                guildId,
                message: {
                    id,
                    channel_id: channelId,
                    attachments: record.attachments.filter(
                        ({ id }) => !removed.has(id),
                    ),
                },
            })
        }

        if (deleted.length)
            Dispatcher.dispatch({
                type: 'MESSAGE_DELETE_BULK',
                ids: deleted,
                channelId,
                guildId,
            })
    })
}

export const removeLog = (record: MessageRecord, guildId?: string) =>
    removeLogs(record.channel_id, [record.id], guildId)

export const hasChannelLogs = (channelId: string) =>
    history.inChannel(channelId).length > 0

export const clearChannelLogs = (channelId: string, guildId?: string) =>
    removeLogs(channelId, history.inChannel(channelId), guildId)

export function clearAllLogs() {
    for (const channelId of history.channels()) clearChannelLogs(channelId)
}

const keepDeleted = (channelId: string, id: string) =>
    !bypassed.has(id) && history.keepDeleted(id, recordOf(channelId, id))

export function interceptMessages(options: Options) {
    settings = options.settings
    onChange = options.onChange

    const on = <T extends object>(
        type: string,
        handle: (payload: T) => T | undefined,
    ) =>
        onFluxEventDispatched<T>(type, payload => {
            try {
                return handle(payload as T) as typeof payload
            } catch (error) {
                options.onError(error)
                return payload
            }
        })

    const onPage = (payload: PagePayload): PagePayload => {
        const { channelId, messages, limit, jump, forICYMI } = payload
        if (!Array.isArray(messages)) return payload
        return {
            ...payload,
            messages: history.mergePage(
                {
                    ...payload,
                    complete: limit !== 0 && !forICYMI,
                    requestedAt: jump ? undefined : payload.requestStartTime,
                },
                recordsOf(channelId),
            ),
        }
    }

    return [
        on<CreatePayload>('MESSAGE_CREATE', payload => {
            if (payload.message && !payload.optimistic)
                history.remember(payload.message)
            return payload
        }),
        ...['LOCAL_MESSAGES_LOADED', 'LOAD_MESSAGES_AROUND_SUCCESS'].map(type =>
            on<{ messages?: RawMessage[] }>(type, payload => {
                history.rememberCached(payload.messages ?? [])
                return payload
            }),
        ),
        on<PagePayload>('LOAD_MESSAGES_SUCCESS', onPage),
        on<SyncPayload>('BACKGROUND_SYNC_CHANNEL_MESSAGES', payload => {
            const channels = Object.entries(payload.changesByChannelId ?? {})
            return {
                ...payload,
                changesByChannelId: Object.fromEntries(
                    channels.map(([channelId, delta]) => {
                        const { changes, kept } = history.mergeChanges(
                            delta,
                            id => recordOf(channelId, id),
                        )
                        rerenderLater(channelId, kept)
                        return [channelId, changes]
                    }),
                ),
            }
        }),
        on<DeletePayload>('MESSAGE_DELETE', payload => {
            const { id, channelId, guildId } = payload
            if (!keepDeleted(channelId, id) || !recordOf(channelId, id))
                return payload
            return rerender(channelId, id, guildId) as unknown as DeletePayload
        }),
        on<BulkDeletePayload>('MESSAGE_DELETE_BULK', payload => {
            const { ids, channelId, guildId } = payload
            const kept = new Set(ids.filter(id => keepDeleted(channelId, id)))
            if (!kept.size) return payload

            rerenderLater(channelId, [...kept], guildId)
            const rest = ids.filter(id => !kept.has(id))
            return rest.length ? { ...payload, ids: rest } : undefined
        }),
        on<UpdatePayload>('MESSAGE_UPDATE', payload => {
            const { message } = payload
            if (!message?.id || bypassed.has(message.id)) return payload
            const record = recordOf(message.channel_id, message.id)
            return { ...payload, message: history.update(message, record) }
        }),
    ]
}

export function resetLogs() {
    history.clear()
    changed.clear()
    onChange = () => {}
}
