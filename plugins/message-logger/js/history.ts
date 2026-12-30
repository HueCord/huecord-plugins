import {
    clone,
    compareIds,
    EphemeralFlag,
    editedAt,
    isUserMessage,
    rawOf,
    savedCopy,
    sentAt,
    visible,
} from './messages'
import type { Attachment, MessageRecord, RawMessage } from './messages'
import type { Settings } from './shared'

export interface Edit {
    content: string
    at: number
}

export interface Log {
    channelId: string
    deleted: boolean
    highlighted: boolean
    edits: Edit[]
    removedAttachments: Attachment[]
    message?: RawMessage
    at: number
}

export interface SavedHistory {
    version: 1
    logs: Record<string, Log>
}

export interface Page {
    channelId: string
    messages: RawMessage[]
    isBefore?: boolean
    isAfter?: boolean
    hasMoreBefore?: boolean
    hasMoreAfter?: boolean
    complete: boolean
    requestedAt?: number
}

export interface ChannelChanges {
    new_messages?: RawMessage[]
    modified_messages?: RawMessage[]
    deleted_message_ids?: string[]
}

interface Options {
    settings(): Settings
    selfId(): string | undefined
    now?(): number
    onChange?(): void
    onMark?(id: string): void
}

const isLog = (value: unknown): value is Log => {
    const log = value as Partial<Log> | null | undefined
    return (
        typeof log?.at === 'number' &&
        typeof log.channelId === 'string' &&
        Array.isArray(log.edits)
    )
}

type Known = Pick<MessageRecord, 'id' | 'channel_id'> & {
    author?: { id: string; bot?: boolean }
    flags?: number
    type?: number
}

export const MaxLogs = 1_000
export const MaxAgeMs = 30 * 24 * 60 * 60 * 1000
const MaxEdits = 20
const MaxSeen = 3_000
const SettleMs = 5_000

export function createHistory({
    settings,
    selfId,
    now = Date.now,
    onChange = () => {},
    onMark = () => {},
}: Options) {
    const logs = new Map<string, Log>()
    const seen = new Map<string, RawMessage>()
    const ranges = new Map<string, { oldest: string; newest: string }>()

    function touch(id: string) {
        onMark(id)
        onChange()
    }

    function prune() {
        const limit = now() - MaxAgeMs
        for (const [id, log] of logs) if (log.at < limit) logs.delete(id)
        if (logs.size <= MaxLogs) return
        const oldest = [...logs].sort(([, a], [, b]) => a.at - b.at)
        for (const [id] of oldest.slice(0, logs.size - MaxLogs)) logs.delete(id)
    }

    function logOf({ id, channel_id }: Known) {
        let log = logs.get(id)
        if (!log) {
            log = {
                channelId: channel_id,
                deleted: false,
                highlighted: true,
                edits: [],
                removedAttachments: [],
                at: now(),
            }
            logs.set(id, log)
            if (logs.size > MaxLogs) prune()
        }
        log.at = now()
        return log
    }

    function shouldLog({ author, flags = 0 }: Known) {
        const { ignoreBots, ignoreSelf } = settings()
        if (flags & EphemeralFlag) return false
        if (ignoreBots && author?.bot) return false
        return !ignoreSelf || author?.id !== selfId()
    }

    function remember(message: RawMessage) {
        const known = seen.get(message.id)
        if (
            known &&
            editedAt(known.edited_timestamp) >
                editedAt(message.edited_timestamp)
        )
            return
        if (!known && (!message.author || message.content === undefined)) return

        seen.delete(message.id)
        seen.set(message.id, known ? { ...known, ...message } : message)
        if (seen.size > MaxSeen) seen.delete(seen.keys().next().value!)
    }

    function noteEdit(known: Known, before?: string, after?: string) {
        if (!settings().logEdits || !before || after === undefined) return
        if (visible(before) === visible(after)) return
        if (logs.get(known.id)?.edits.at(-1)?.content === before) return

        const log = logOf(known)
        log.edits = [...log.edits, { content: before, at: now() }].slice(
            -MaxEdits,
        )
        touch(known.id)
    }

    function keepAttachments(
        known: Known & { attachments?: Attachment[] },
        next: Attachment[],
    ) {
        if (!settings().logDeletes) return next
        const ids = new Set(next.map(({ id }) => id))
        const missing = (known.attachments ?? []).filter(
            ({ id }) => !ids.has(id),
        )
        if (!missing.length) return next

        const log = logOf(known)
        const saved = new Set(log.removedAttachments.map(({ id }) => id))
        const fresh = missing.filter(({ id }) => !saved.has(id))
        if (fresh.length) {
            log.removedAttachments = [
                ...log.removedAttachments,
                ...clone(fresh),
            ]
            touch(known.id)
        }
        return [...next, ...missing]
    }

    function update<T extends Partial<RawMessage> & { id: string }>(
        message: T,
        record?: MessageRecord,
    ): T {
        const known = record ?? seen.get(message.id)
        let next = message
        if (known && shouldLog(known)) {
            noteEdit(known, known.content, message.content)
            if (message.attachments)
                next = {
                    ...message,
                    attachments: keepAttachments(known, message.attachments),
                }
        }
        remember(message as unknown as RawMessage)
        return next
    }

    function markDeleted(known: Known, raw: RawMessage) {
        const log = logOf(known)
        log.deleted = true
        log.message = savedCopy(raw)
        touch(known.id)
    }

    function keepDeleted(id: string, record?: MessageRecord) {
        const raw = seen.get(id)
        const known = record ?? raw
        if (logs.get(id)?.deleted) return true
        if (
            !known ||
            !settings().logDeletes ||
            !shouldLog(known) ||
            (record && record.state !== 'SENT')
        ) {
            seen.delete(id)
            return false
        }
        markDeleted(known, raw ?? rawOf(record!))
        return true
    }

    function boundsOf(page: Page) {
        const { channelId, messages, isBefore, isAfter } = page
        const ids = messages.map(({ id }) => id).sort(compareIds)
        const range = ranges.get(channelId)
        const oldest = ids[0]
        const newest = ids.at(-1)

        const after =
            isAfter && range
                ? range.newest
                : isAfter || page.hasMoreBefore
                  ? oldest
                  : undefined
        const before =
            isBefore && range
                ? range.oldest
                : isBefore || page.hasMoreAfter
                  ? newest
                  : undefined

        if (oldest && newest)
            ranges.set(
                channelId,
                range && (isBefore || isAfter)
                    ? {
                          oldest: isBefore ? oldest : range.oldest,
                          newest: isAfter ? newest : range.newest,
                      }
                    : { oldest, newest },
            )

        const empty = !ids.length
        const closedAt =
            isBefore || isAfter || page.hasMoreAfter || !page.requestedAt
                ? 0
                : page.requestedAt - SettleMs
        return {
            contains: (id: string) =>
                !(empty && (page.hasMoreBefore || page.hasMoreAfter)) &&
                (after === undefined || compareIds(id, after) > 0) &&
                (before === undefined || compareIds(id, before) < 0),
            surrounds: (id: string) =>
                !empty &&
                compareIds(id, oldest!) > 0 &&
                (compareIds(id, newest!) < 0 || sentAt(id) < closedAt),
        }
    }

    function noteEditedAway(message: RawMessage, record?: MessageRecord) {
        const raw = seen.get(message.id)
        const known = raw ?? record
        if (!known || !shouldLog(known)) return
        const last = editedAt(
            raw ? raw.edited_timestamp : record!.editedTimestamp,
        )
        if (editedAt(message.edited_timestamp) > last)
            noteEdit(known, known.content, message.content)
    }

    function noteDeletedAway(
        page: Page,
        records: Map<string, MessageRecord>,
        surrounds: (id: string) => boolean,
    ) {
        if (!settings().logDeletes) return
        const present = new Set(page.messages.map(({ id }) => id))
        const gone = (known: Known) =>
            known.channel_id === page.channelId &&
            !present.has(known.id) &&
            !logs.get(known.id)?.deleted &&
            surrounds(known.id) &&
            isUserMessage(known) &&
            shouldLog(known)

        for (const raw of [...seen.values()])
            if (gone(raw)) markDeleted(raw, raw)
        for (const record of records.values())
            if (record.state === 'SENT' && gone(record))
                markDeleted(record, seen.get(record.id) ?? rawOf(record))
    }

    function withRemovedAttachments(message: RawMessage): RawMessage {
        const removed = logs.get(message.id)?.removedAttachments
        if (!removed?.length) return message
        const attachments = message.attachments ?? []
        const ids = new Set(attachments.map(({ id }) => id))
        const missing = removed.filter(({ id }) => !ids.has(id))
        return missing.length
            ? { ...message, attachments: [...attachments, ...clone(missing)] }
            : message
    }

    function mergePage(page: Page, stored: readonly MessageRecord[] = []) {
        if (!page.complete) {
            for (const message of page.messages) remember(message)
            return page.messages.map(withRemovedAttachments)
        }

        const records = new Map(stored.map(record => [record.id, record]))
        const { contains, surrounds } = boundsOf(page)

        for (const message of page.messages)
            noteEditedAway(message, records.get(message.id))
        noteDeletedAway(page, records, surrounds)
        for (const message of page.messages) remember(message)

        const present = new Set(page.messages.map(({ id }) => id))
        const restored = [...logs]
            .filter(
                ([id, log]) =>
                    log.deleted &&
                    log.message &&
                    log.channelId === page.channelId &&
                    !present.has(id) &&
                    contains(id),
            )
            .map(([, log]) => clone(log.message!))

        const messages = page.messages.map(withRemovedAttachments)
        return restored.length
            ? [...messages, ...restored].sort((a, b) => compareIds(b.id, a.id))
            : messages
    }

    function mergeChanges(
        changes: ChannelChanges,
        recordOf: (id: string) => MessageRecord | undefined,
    ) {
        for (const message of changes.new_messages ?? []) remember(message)
        const modified = changes.modified_messages?.map(message =>
            update(message, recordOf(message.id)),
        )
        const kept: string[] = []
        const deleted = changes.deleted_message_ids?.filter(id => {
            if (!keepDeleted(id, recordOf(id))) return true
            kept.push(id)
            return false
        })
        return {
            changes: {
                ...changes,
                ...(modified && { modified_messages: modified }),
                ...(deleted && { deleted_message_ids: deleted }),
            },
            kept,
        }
    }

    return {
        get: (id: string) => logs.get(id),
        size: () => logs.size,
        remember,
        rememberCached(messages: readonly RawMessage[]) {
            for (const message of messages)
                if (!seen.has(message.id)) remember(message)
        },
        update,
        keepDeleted,
        mergePage,
        mergeChanges,
        toggleHighlight(id: string) {
            const log = logs.get(id)
            if (!log) return false
            log.highlighted = !log.highlighted
            touch(id)
            return true
        },
        remove(id: string) {
            const log = logs.get(id)
            if (!log) return undefined
            logs.delete(id)
            if (log.deleted) seen.delete(id)
            touch(id)
            return log
        },
        inChannel: (channelId: string) =>
            [...logs]
                .filter(([, log]) => log.channelId === channelId)
                .map(([id]) => id),
        channels: () => [
            ...new Set([...logs.values()].map(log => log.channelId)),
        ],
        save(): SavedHistory {
            prune()
            return { version: 1, logs: Object.fromEntries(logs) }
        },
        restore(saved: Partial<SavedHistory> | undefined) {
            if (saved?.version !== 1 || !saved.logs) return
            for (const [id, log] of Object.entries(saved.logs)) {
                if (!isLog(log)) continue
                const current = logs.get(id)
                if (!current) logs.set(id, log)
                else
                    logs.set(id, {
                        ...current,
                        deleted: current.deleted || log.deleted,
                        message: current.message ?? log.message,
                        edits: [...log.edits, ...current.edits].slice(
                            -MaxEdits,
                        ),
                    })
            }
            prune()
        },
        clear() {
            logs.clear()
            seen.clear()
            ranges.clear()
        },
    }
}

export type History = ReturnType<typeof createHistory>
