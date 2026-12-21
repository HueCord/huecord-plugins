import { Stores } from '@huecord/discord/flux'
import { lookupModule } from '@huecord/modules/finders'
import { withProps } from '@huecord/modules/finders/filters'
import { displayUser } from './info'
import type { GuildSnapshot, UserLike } from './info'

interface GuildRecord {
    id: string
    name: string
    icon?: string | null
    banner?: string | null
    splash?: string | null
    description?: string | null
    ownerId?: string | null
    premiumTier?: number
    premiumSubscriberCount?: number
    verificationLevel?: number
    features?: Iterable<string>
    vanityURLCode?: string | null
    joinedAt?: Date | string | number | null
}

interface ChannelLike {
    type: number
}

interface GuildStore {
    getGuild(id: string): GuildRecord | undefined
}

interface MemberCountStore {
    getMemberCount(id: string): number | null | undefined
}

interface ChannelStore {
    getMutableGuildChannelsForGuild(
        id: string,
    ): Record<string, ChannelLike> | undefined
}

interface RoleStore {
    getNumRoles?(id: string): number
    getUnsafeMutableRoles?(id: string): Record<string, unknown> | undefined
}

interface UserStore {
    getUser(id: string): UserLike | undefined
}

interface NativeHttp {
    get(options: { url: string }): Promise<{ body?: unknown }>
}

const store = <T>(name: string) =>
    Stores[name] as unknown as Partial<T> | undefined

const attempt = <T>(read: () => T): T | undefined => {
    try {
        return read()
    } catch {
        return undefined
    }
}

function toTime(value: GuildRecord['joinedAt']): number | null {
    if (value == null) return null
    const time =
        value instanceof Date ? value.getTime() : Date.parse(String(value))
    return Number.isFinite(time) ? time : null
}

function roleCount(id: string): number | null {
    const roles = store<RoleStore>('GuildRoleStore')
    const counted = attempt(() => roles?.getNumRoles?.(id))
    if (typeof counted === 'number') return counted
    const all = attempt(() => roles?.getUnsafeMutableRoles?.(id))
    return all ? Object.keys(all).length : null
}

export function readGuild(id: string): GuildSnapshot | undefined {
    const guild = attempt(() => store<GuildStore>('GuildStore')?.getGuild?.(id))
    if (!guild) return undefined

    const channels = attempt(() =>
        store<ChannelStore>('ChannelStore')?.getMutableGuildChannelsForGuild?.(
            id,
        ),
    )
    const memberCount = attempt(() =>
        store<MemberCountStore>('GuildMemberCountStore')?.getMemberCount?.(id),
    )

    return {
        id: guild.id,
        name: guild.name,
        icon: guild.icon,
        banner: guild.banner,
        splash: guild.splash,
        description: guild.description,
        ownerId: guild.ownerId,
        ownerName: cachedUserName(guild.ownerId),
        premiumTier: guild.premiumTier,
        premiumSubscriberCount: guild.premiumSubscriberCount,
        verificationLevel: guild.verificationLevel,
        features: guild.features ? [...guild.features] : [],
        vanityURLCode: guild.vanityURLCode,
        memberCount: typeof memberCount === 'number' ? memberCount : null,
        channelTypes: channels
            ? Object.values(channels).map(channel => channel.type)
            : [],
        roleCount: roleCount(id),
        joinedAt: toTime(guild.joinedAt),
    }
}

export function cachedUserName(id: string | null | undefined): string | null {
    if (!id) return null
    const user = attempt(() => store<UserStore>('UserStore')?.getUser?.(id))
    return user?.username ? displayUser(user) : null
}

let http: NativeHttp | undefined

export async function fetchUserName(id: string): Promise<string | null> {
    http ??= (
        lookupModule(withProps('HTTP', 'post'))[0] as
            | { HTTP: NativeHttp }
            | undefined
    )?.HTTP
    if (!http) return null

    const { body } = await http.get({ url: `/users/${id}` })
    const user = body as UserLike | undefined
    return user?.username ? displayUser(user) : null
}
