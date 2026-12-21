import { Stores } from '@huecord/discord/flux'
import { cloneElement, isValidElement } from 'react'
import { mentionColorOf, nameColorOf } from './colors'
import type { DiscordModules } from '@huecord/discord/types'
import type { ReactElement } from 'react'
import type { MemberColors } from './colors'
import type { TreeOps } from './tree'

type AnyElement = ReactElement<Record<string, any>>

const GuildMemberStore = () =>
    Stores.GuildMemberStore as DiscordModules.Flux.Store<{
        getMember(guildId: string, userId: string): MemberColors | null
    }>

const ChannelStore = () =>
    Stores.ChannelStore as DiscordModules.Flux.Store<{
        getChannel(id: string): { guild_id?: string | null } | undefined
    }>

const UserStore = () =>
    Stores.UserStore as DiscordModules.Flux.Store<{
        getUser(id: string): object | undefined
    }>

export const memberOf = (guildId: string, userId: string) =>
    GuildMemberStore().getMember(guildId, userId)

export const mentionColor = (userId: string, guildId: string) =>
    mentionColorOf(memberOf(guildId, userId))

export function nameColor(
    guildId: string | null | undefined,
    userId: string | null | undefined,
) {
    if (!guildId || !userId) return
    return nameColorOf(memberOf(guildId, userId))
}

export const guildIdOfChannel = (channelId: string | null | undefined) =>
    channelId ? ChannelStore().getChannel(channelId)?.guild_id : undefined

export const isKnownUser = (userId: string) => !!UserStore().getUser(userId)

export const reactOps: TreeOps<AnyElement> = {
    isElement: (node): node is AnyElement => isValidElement(node),
    clone: (element, props) => cloneElement(element, props),
}
