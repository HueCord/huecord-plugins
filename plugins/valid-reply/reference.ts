export const ReferenceState = {
    Loaded: 0,
    NotLoaded: 1,
    Deleted: 2,
} as const

export interface Reference {
    channelId: string
    messageId: string
    guildId?: string
}

export interface MessageReferenceLike {
    channel_id?: string | null
    message_id?: string | null
    guild_id?: string | null
    type?: number | null
}

export interface RowMessageLike {
    channel_id?: string
    messageReference?: MessageReferenceLike | null
}

export interface ReferenceResult<T = unknown> {
    state: number
    message?: T
}

export interface RawMessage {
    id: string
    [key: string]: unknown
}

export type ErrorOutcome =
    | { kind: 'limited'; retryAfterMs: number }
    | { kind: 'missing' }
    | { kind: 'failed' }

const ForwardReferenceType = 1
const DefaultRetryAfterMs = 5000
const MissingStatuses = new Set([403, 404])
const TooManyRequests = 429

export function replyReference(
    message: RowMessageLike | null | undefined,
): Reference | undefined {
    const reference = message?.messageReference
    if (!reference?.message_id || reference.type === ForwardReferenceType)
        return undefined

    const channelId = reference.channel_id ?? message?.channel_id
    if (!channelId) return undefined

    return reference.guild_id
        ? {
              channelId,
              messageId: reference.message_id,
              guildId: reference.guild_id,
          }
        : { channelId, messageId: reference.message_id }
}

export const referenceKey = ({ channelId, messageId }: Reference) =>
    `${channelId}:${messageId}`

export const needsFetch = (state: number | undefined) =>
    state === ReferenceState.NotLoaded || state === ReferenceState.Deleted

export function pickMessage(body: unknown, id: string): RawMessage | undefined {
    if (!Array.isArray(body)) return undefined
    return body.find(
        (message): message is RawMessage =>
            typeof message === 'object' &&
            message !== null &&
            message.id === id,
    )
}

export function classifyError(error: unknown): ErrorOutcome {
    const { status, body } = (error ?? {}) as {
        status?: unknown
        body?: { retry_after?: unknown }
    }
    const code = Number(status)

    if (code === TooManyRequests) {
        const seconds = Number(body?.retry_after)
        return {
            kind: 'limited',
            retryAfterMs:
                Number.isFinite(seconds) && seconds > 0
                    ? Math.ceil(seconds * 1000)
                    : DefaultRetryAfterMs,
        }
    }

    return MissingStatuses.has(code) ? { kind: 'missing' } : { kind: 'failed' }
}

export function resolveReference<T, R extends ReferenceResult<T>>(
    original: R,
    record: T | undefined,
): R | ReferenceResult<T> {
    if (record === undefined || !needsFetch(original?.state)) return original
    return { state: ReferenceState.Loaded, message: record }
}
