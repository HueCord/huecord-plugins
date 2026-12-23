import type { CleanForm } from './actions'

export type PlaceKind = 'dm' | 'group' | 'channel' | 'guild'

export interface Place {
    kind: PlaceKind
    channelId: string | null
    guildId: string | null
    name?: string
}

export interface ChannelLike {
    id: string
    guild_id?: string | null
    name?: string
    type: number
}

export interface CleanOption {
    id: string
    icon: string
    label: string
    form: CleanForm
}

const HueCordChannelId = '10871635972190210'
const DmType = 1
const GroupType = 3
const TextChannelTypes = new Set([0, 1, 2, 3, 5, 10, 11, 12, 13])

const HourMs = 3_600_000
const DayMs = 24 * HourMs

export function placeOf(channel: ChannelLike | null | undefined): Place | null {
    if (
        !channel ||
        channel.id === HueCordChannelId ||
        !TextChannelTypes.has(channel.type)
    )
        return null
    return {
        kind:
            channel.type === DmType
                ? 'dm'
                : channel.type === GroupType
                  ? 'group'
                  : 'channel',
        channelId: channel.id,
        guildId: channel.guild_id ?? null,
        name: channel.name || undefined,
    }
}

export const guildPlace = (guildId: string, name?: string): Place => ({
    kind: 'guild',
    channelId: null,
    guildId,
    name,
})

export function placeText({ kind, name }: Place) {
    switch (kind) {
        case 'dm':
            return 'Nesta conversa'
        case 'group':
            return name ? `No grupo ${name}` : 'Neste grupo'
        case 'channel':
            return name ? `Em #${name}` : 'Neste canal'
        case 'guild':
            return name
                ? `Em todos os canais de ${name}`
                : 'Em todos os canais do servidor'
    }
}

export const QuickOptions: CleanOption[] = [
    {
        id: 'all',
        icon: 'TrashIcon',
        label: 'Apagar todas as minhas mensagens',
        form: {},
    },
    {
        id: 'media',
        icon: 'ImageIcon',
        label: 'Apagar só fotos, vídeos e arquivos',
        form: { kinds: 'anexo' },
    },
    {
        id: 'links',
        icon: 'LinkIcon',
        label: 'Apagar só links',
        form: { kinds: 'link' },
    },
]

export const AmountOptions: CleanOption[] = [10, 50, 100, 500].map(amount => ({
    id: `amount-${amount}`,
    icon: 'ListBulletsIcon',
    label: `Últimas ${amount} mensagens`,
    form: { amount: String(amount) },
}))

const Periods: [label: string, ms: number][] = [
    ['Última hora', HourMs],
    ['Últimas 24 horas', DayMs],
    ['Últimos 7 dias', 7 * DayMs],
    ['Últimos 30 dias', 30 * DayMs],
]

export const periodOptions = (now: number): CleanOption[] =>
    Periods.map(([label, ms]) => ({
        id: `period-${ms}`,
        icon: 'ClockIcon',
        label,
        form: { sinceMs: now - ms },
    }))

export const formFor = (place: Place, option: CleanOption): CleanForm => ({
    ...option.form,
    wholeGuild: place.kind === 'guild',
})
