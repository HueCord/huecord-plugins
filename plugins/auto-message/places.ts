import type { Place } from './entries'

const HueCordChannelId = '10871635972190210'
const DmType = 1
const TextTypes = new Set([0, 1, 2, 3, 5, 10, 11, 12, 13])

export interface ChannelLike {
    id: string
    guild_id?: string | null
    name?: string
    type: number
}

export function placeFrom(
    channel: ChannelLike | null | undefined,
    guildName: string | undefined,
): Place | null {
    if (
        !channel ||
        channel.id === HueCordChannelId ||
        !TextTypes.has(channel.type)
    )
        return null

    const guildId = channel.guild_id || null
    const name = guildId
        ? `#${channel.name || 'canal'}${guildName ? ` em ${guildName}` : ''}`
        : channel.name ||
          (channel.type === DmType ? 'Conversa privada' : 'Grupo')
    return { channelId: channel.id, guildId, name }
}
