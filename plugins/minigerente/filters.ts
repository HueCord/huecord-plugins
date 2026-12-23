export type Kind = 'file' | 'image' | 'video' | 'link' | 'embed' | 'sticker'

export interface MessageFilter {
    after: number | null
    before: number | null
    content: string
    has: Kind[]
    keepPinned: boolean
    limit: number | null
}

export interface SearchTarget {
    channelId: string | null
    guildId: string | null
}

const DiscordEpoch = 1_420_070_400_000
const LinkPattern = /https?:\/\/\S/i

const KindNames: Record<string, Kind> = {
    anexo: 'file',
    anexos: 'file',
    arquivo: 'file',
    arquivos: 'file',
    imagem: 'image',
    imagens: 'image',
    foto: 'image',
    fotos: 'image',
    video: 'video',
    videos: 'video',
    link: 'link',
    links: 'link',
    embed: 'embed',
    embeds: 'embed',
    figurinha: 'sticker',
    figurinhas: 'sticker',
    sticker: 'sticker',
    stickers: 'sticker',
}

const KindLabels: Record<Kind, string> = {
    file: 'com anexo',
    image: 'com imagem',
    video: 'com vídeo',
    link: 'com link',
    embed: 'com embed',
    sticker: 'com figurinha',
}

export const fold = (text: unknown) =>
    String(text ?? '')
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()

export const snowflakeMs = (id: string) =>
    Number(BigInt(id) >> 22n) + DiscordEpoch

export const snowflakeAt = (ms: number) =>
    (BigInt(Math.max(0, ms - DiscordEpoch)) << 22n).toString()

export const emptyFilter = (): MessageFilter => ({
    after: null,
    before: null,
    content: '',
    has: [],
    keepPinned: false,
    limit: null,
})

export function parseDate(text: string, end = false) {
    const match = text
        .trim()
        .match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/)
    if (!match) return Number.NaN
    const [day, month] = [Number(match[1]), Number(match[2])]
    const year =
        match[3]!.length === 2 ? 2000 + Number(match[3]) : Number(match[3])
    const date = end
        ? new Date(year, month - 1, day, 23, 59, 59, 999)
        : new Date(year, month - 1, day)
    if (date.getDate() !== day || date.getMonth() !== month - 1)
        return Number.NaN
    return date.getTime()
}

export function parseKinds(text: string) {
    const kinds: Kind[] = []
    const invalid: string[] = []
    for (const word of text.split(/[\s,;]+/).filter(Boolean)) {
        const kind = KindNames[fold(word)]
        if (!kind) invalid.push(word)
        else if (!kinds.includes(kind)) kinds.push(kind)
    }
    return { kinds, invalid }
}

export function formatDate(ms: number) {
    const date = new Date(ms)
    return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`
}

function formatTime(ms: number) {
    const date = new Date(ms)
    const [hours, minutes] = [date.getHours(), date.getMinutes()]
    if (!hours && !minutes) return ''
    return ` às ${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}

function messageHas(message: any, kind: Kind) {
    const attachments: any[] = Array.isArray(message.attachments)
        ? message.attachments
        : []
    const embeds: any[] = Array.isArray(message.embeds) ? message.embeds : []
    const typed = (prefix: string) =>
        attachments.some(a => String(a.content_type ?? '').startsWith(prefix))

    switch (kind) {
        case 'file':
            return attachments.length > 0
        case 'image':
            return (
                typed('image/') ||
                embeds.some(e => e.type === 'image' || e.image)
            )
        case 'video':
            return (
                typed('video/') ||
                embeds.some(e => e.type === 'video' || e.video)
            )
        case 'link':
            return LinkPattern.test(message.content ?? '')
        case 'embed':
            return embeds.length > 0
        case 'sticker':
            return (
                (message.sticker_items?.length ??
                    message.stickers?.length ??
                    0) > 0
            )
    }
}

export function matchesFilter(message: any, filter: MessageFilter) {
    const time = snowflakeMs(message.id)
    if (filter.after !== null && time < filter.after) return false
    if (filter.before !== null && time > filter.before) return false
    if (filter.content && !fold(message.content).includes(fold(filter.content)))
        return false
    if (filter.keepPinned && message.pinned) return false
    if (
        filter.has.length &&
        !filter.has.some(kind => messageHas(message, kind))
    )
        return false
    return true
}

export function searchQuery(
    userId: string,
    target: SearchTarget,
    filter: MessageFilter,
    cursor: string | null,
) {
    const query: Record<string, string> = { author_id: userId }
    if (target.guildId) query.include_nsfw = 'true'
    if (target.guildId && target.channelId) query.channel_id = target.channelId
    if (filter.after !== null && filter.after > DiscordEpoch)
        query.min_id = (BigInt(snowflakeAt(filter.after)) - 1n).toString()
    const until = filter.before !== null ? snowflakeAt(filter.before + 1) : null
    const maxId =
        cursor && (!until || BigInt(cursor) < BigInt(until)) ? cursor : until
    if (maxId) query.max_id = maxId
    if (filter.content) query.content = filter.content
    if (filter.keepPinned) query.pinned = 'false'
    if (filter.has.length === 1) query.has = filter.has[0]!
    query.offset = '0'
    return query
}

export function filterSummary(filter: MessageFilter) {
    const parts: string[] = []
    if (filter.limit)
        parts.push(
            filter.limit === 1
                ? 'a mais recente'
                : `as ${filter.limit} mais recentes`,
        )
    if (filter.after !== null)
        parts.push(
            `desde ${formatDate(filter.after)}${formatTime(filter.after)}`,
        )
    if (filter.before !== null) parts.push(`até ${formatDate(filter.before)}`)
    if (filter.content) parts.push(`contendo "${filter.content}"`)
    if (filter.has.length)
        parts.push(filter.has.map(kind => KindLabels[kind]).join(' ou '))
    if (filter.keepPinned) parts.push('mantendo as fixadas')
    return parts.length ? parts.join(' · ') : 'todas as suas mensagens'
}
