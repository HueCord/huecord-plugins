export interface Attachment {
    id: string
}

export interface RawMessage {
    id: string
    channel_id: string
    content?: string
    author?: { id: string; bot?: boolean }
    attachments?: Attachment[]
    edited_timestamp?: string | null
    flags?: number
    type?: number
    [key: string]: unknown
}

export interface MessageRecord {
    id: string
    channel_id: string
    content: string
    state: string
    flags: number
    type?: number
    author: {
        id: string
        bot?: boolean
        username?: string
        globalName?: string | null
        discriminator?: string
        avatar?: string | null
    }
    attachments: Attachment[]
    editedTimestamp?: unknown
}

export const EphemeralFlag = 1 << 6

const DiscordEpoch = 1_420_070_400_000
const MaxExtrasLength = 8_000
const UserMessageTypes = new Set([0, 19, 20, 23])

const SavedFields = [
    'id',
    'channel_id',
    'guild_id',
    'type',
    'content',
    'author',
    'webhook_id',
    'application_id',
    'timestamp',
    'edited_timestamp',
    'flags',
    'tts',
    'pinned',
    'attachments',
    'mentions',
    'mention_roles',
    'mention_everyone',
    'message_reference',
    'message_snapshots',
    'sticker_items',
] as const

const ExtraFields = ['embeds', 'components', 'referenced_message'] as const

export const compareIds = (a: string, b: string) =>
    a.length - b.length || (a < b ? -1 : a > b ? 1 : 0)

export const visible = (content: string) => content.replace(/\u200b+$/, '')

export const isUserMessage = ({ type }: { type?: number }) =>
    UserMessageTypes.has(type ?? 0)

export const editedAt = (value: unknown) => {
    if (value === null || value === undefined) return 0
    return new Date(value as string).getTime() || 0
}

export const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value))

export const sentAt = (id: string) =>
    Math.floor(Number(id) / 2 ** 22) + DiscordEpoch

export function rawOf(record: MessageRecord): RawMessage {
    const { id, channel_id, content, flags, type, author } = record
    return {
        id,
        channel_id,
        content,
        flags,
        type: type ?? 0,
        timestamp: new Date(sentAt(id)).toISOString(),
        edited_timestamp: null,
        author: {
            id: author.id,
            bot: author.bot,
            username: author.username,
            global_name: author.globalName,
            discriminator: author.discriminator,
            avatar: author.avatar,
        } as RawMessage['author'],
        attachments: record.attachments,
        embeds: [],
        mentions: [],
        mention_roles: [],
        mention_everyone: false,
        pinned: false,
        tts: false,
    }
}

const pick = (message: RawMessage, fields: readonly string[]) =>
    Object.fromEntries(
        fields
            .filter(field => message[field] !== undefined)
            .map(field => [field, message[field]]),
    )

export function savedCopy(message: RawMessage): RawMessage {
    const saved = { embeds: [], ...pick(message, SavedFields) }
    const extras = JSON.stringify(pick(message, ExtraFields))
    return clone({
        ...saved,
        ...(extras.length <= MaxExtrasLength ? JSON.parse(extras) : {}),
    }) as unknown as RawMessage
}
