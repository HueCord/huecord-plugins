import { Dispatcher } from '@huecord/discord/common/flux'
import { getStore } from '@huecord/discord/flux'
import { getModules, lookupModule } from '@huecord/modules/finders'
import { withName, withProps } from '@huecord/modules/finders/filters'
import { before, instead } from '@huecord/patcher'
import { getErrorStack } from '@huecord/utils/error'
import { createChannelVersions, createRecordCache } from './cache'
import { createFetchQueue } from './queue'
import {
    classifyError,
    needsFetch,
    pickMessage,
    referenceKey,
    replyReference,
    resolveReference,
} from './reference'
import type { DiscordModules } from '@huecord/discord/types'
import type { FetchOutcome, FetchQueue } from './queue'
import type {
    MessageReferenceLike,
    RawMessage,
    Reference,
    ReferenceResult,
    RowMessageLike,
} from './reference'

interface ReferencedMessageStore {
    getMessageByReference(
        reference: MessageReferenceLike | null | undefined,
    ): ReferenceResult
    getMessage(channelId: string, messageId: string): ReferenceResult
    getReplyIdsForChannel(channelId: string): unknown
    emitChange(): void
}

type Store = DiscordModules.Flux.Store<ReferencedMessageStore>

interface MessageRecordUtils {
    createMessageRecord(message: RawMessage): unknown
    updateMessageRecord(record: unknown, message: unknown): unknown
}

interface RowManager {
    prototype: {
        generate(row: { message?: RowMessageLike }): unknown
    }
}

interface NativeHttp {
    get(options: {
        url: string
        query?: Record<string, string>
    }): Promise<{ status: number; body: unknown }>
}

interface MessageDeletePayload {
    id?: string
    ids?: string[]
    channelId?: string
}

interface MessageUpdatePayload {
    message?: { id?: string; channel_id?: string }
}

type Handler<P> = (payload: P) => void

const MaxRecords = 500

const isObject = (value: unknown): value is object =>
    typeof value === 'object' && value !== null

let http: NativeHttp | undefined
let recordUtils: MessageRecordUtils | undefined

function nativeHttp() {
    http ??= (
        lookupModule(withProps('HTTP', 'post'))[0] as
            | { HTTP: NativeHttp }
            | undefined
    )?.HTTP
    if (!http) throw new Error('Módulo HTTP do Discord não encontrado')
    return http
}

function messageRecords() {
    recordUtils ??= lookupModule(
        withProps<MessageRecordUtils>(
            'createMessageRecord',
            'updateMessageRecord',
        ),
    )[0]
    if (!recordUtils)
        throw new Error('Criador de mensagens do Discord não encontrado')
    return recordUtils
}

async function fetchReference(
    reference: Reference,
): Promise<FetchOutcome<RawMessage>> {
    try {
        const { body } = await nativeHttp().get({
            url: `/channels/${reference.channelId}/messages`,
            query: { limit: '1', around: reference.messageId },
        })
        const message = pickMessage(body, reference.messageId)
        return message ? { kind: 'found', message } : { kind: 'missing' }
    } catch (error) {
        return classifyError(error)
    }
}

export default plugin({
    start({ cleanup, plugin }) {
        const records = createRecordCache<unknown>(MaxRecords, key => {
            const [channelId = '', messageId = ''] = key.split(':')
            queue.forget({ channelId, messageId })
        })
        const versions = createChannelVersions()
        const origins = new Map<string, Set<string>>()
        const loaded = new WeakMap<object, ReferenceResult>()
        const timers = new Set<ReturnType<typeof setTimeout>>()
        let store: Store | undefined
        let queue: FetchQueue
        let reported = false

        const report = (message: string, error: unknown) => {
            if (reported) return
            reported = true
            plugin.reportError(`${message}: ${getErrorStack(error)}`)
        }

        const refresh = (channels: Iterable<string>) => {
            for (const channelId of channels) versions.bump(channelId)
            const timer = setTimeout(() => {
                timers.delete(timer)
                try {
                    store?.emitChange()
                } catch (error) {
                    report('Não foi possível atualizar as respostas', error)
                }
            }, 0)
            timers.add(timer)
        }

        const createQueue = () =>
            createFetchQueue<RawMessage>({
                fetch: fetchReference,
                onFound(reference, message) {
                    const key = referenceKey(reference)
                    try {
                        records.set(
                            key,
                            messageRecords().createMessageRecord(message),
                        )
                    } catch (error) {
                        report(
                            'Não foi possível montar a mensagem buscada',
                            error,
                        )
                        return
                    }
                    const channels = origins.get(key) ?? new Set<string>()
                    origins.delete(key)
                    channels.add(reference.channelId)
                    refresh(channels)
                },
                wait: ms =>
                    new Promise(resolve => {
                        const timer = setTimeout(() => {
                            timers.delete(timer)
                            resolve()
                        }, ms)
                        timers.add(timer)
                    }),
                now: Date.now,
            })

        queue = createQueue()

        const request = (message: RowMessageLike | undefined) => {
            const reference = replyReference(message)
            if (!reference || !store || !message?.messageReference) return

            const { state } =
                store.getMessageByReference(message.messageReference) ?? {}
            if (!needsFetch(state)) return

            const key = referenceKey(reference)
            if (!queue.request(reference) && !origins.has(key)) return

            if (origins.size >= MaxRecords && !origins.has(key)) origins.clear()
            const channels = origins.get(key) ?? new Set<string>()
            if (message.channel_id) channels.add(message.channel_id)
            origins.set(key, channels)
        }

        const forget = (channelId: string | undefined, ids: string[]) => {
            if (!channelId) return
            const removed = ids.filter(id =>
                records.delete(referenceKey({ channelId, messageId: id })),
            )
            if (removed.length) refresh([channelId])
        }

        const onDelete: Handler<MessageDeletePayload> = ({
            id,
            ids,
            channelId,
        }) => forget(channelId, ids ?? (id ? [id] : []))

        const onUpdate: Handler<MessageUpdatePayload> = ({ message }) => {
            if (!message?.id || !message.channel_id) return
            const key = referenceKey({
                channelId: message.channel_id,
                messageId: message.id,
            })
            const record = records.get(key)
            if (record === undefined) return
            try {
                records.set(
                    key,
                    messageRecords().updateMessageRecord(record, message),
                )
                refresh([message.channel_id])
            } catch (error) {
                report('Não foi possível atualizar a mensagem buscada', error)
            }
        }

        const onLogout = () => {
            queue.stop()
            queue = createQueue()
            records.clear()
            origins.clear()
            versions.clear()
        }

        const subscriptions: [string, Handler<any>][] = [
            ['MESSAGE_DELETE', onDelete],
            ['MESSAGE_DELETE_BULK', onDelete],
            ['MESSAGE_UPDATE', onUpdate],
            ['LOGOUT', onLogout],
        ]
        for (const [type, handler] of subscriptions)
            Dispatcher.subscribe(type, handler)

        cleanup(() => {
            for (const [type, handler] of subscriptions)
                Dispatcher.unsubscribe(type, handler)
            queue.stop()
            for (const timer of timers) clearTimeout(timer)
            timers.clear()
            records.clear()
            origins.clear()
            versions.clear()
            store?.emitChange()
        })

        cleanup(
            getStore<ReferencedMessageStore>(
                'ReferencedMessageStore',
                found => {
                    store = found

                    const lookup = (
                        channelId: string | null | undefined,
                        messageId: string | null | undefined,
                        result: ReferenceResult,
                    ) => {
                        if (!channelId || !messageId) return result
                        const record = records.get(
                            referenceKey({ channelId, messageId }),
                        )
                        const next = resolveReference(result, record)
                        if (next === result || !isObject(record)) return next

                        const cached = loaded.get(record)
                        if (cached) return cached
                        loaded.set(record, next)
                        return next
                    }

                    cleanup(
                        instead(
                            found,
                            'getMessageByReference',
                            (args, original) =>
                                lookup(
                                    args[0]?.channel_id,
                                    args[0]?.message_id,
                                    Reflect.apply(original, found, args),
                                ),
                        ),
                        instead(found, 'getMessage', (args, original) =>
                            lookup(
                                args[0],
                                args[1],
                                Reflect.apply(original, found, args),
                            ),
                        ),
                        instead(
                            found,
                            'getReplyIdsForChannel',
                            (args, original) =>
                                versions.wrap(
                                    args[0],
                                    Reflect.apply(original, found, args),
                                ),
                        ),
                    )
                },
            ),
        )

        cleanup(
            getModules(withName<RowManager>('RowManager'), ({ prototype }) => {
                cleanup(
                    before(prototype, 'generate', args => {
                        try {
                            request(args[0]?.message)
                        } catch (error) {
                            report(
                                'Não foi possível verificar a resposta',
                                error,
                            )
                        }
                        return args
                    }),
                )
            }),
        )
    },
})
