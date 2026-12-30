const DiscordEpoch = 1_420_070_400_000
const MaxBitrate = 96_000
const MaxUserLimit = 99
const MaxTopicLength = 1024
const RequireTagFlag = 1 << 4
const RoleOverwrite = 0
const CdnBase = 'https://cdn.discordapp.com'

export const TargetMaxAgeMs = 24 * 60 * 60 * 1000
export const MaxEmojisPerKind = 50
export const MaxSounds = 8

export const ChannelKind = {
    Text: 0,
    Voice: 2,
    Category: 4,
    Forum: 15,
} as const

const KindByType: Record<number, number> = {
    0: ChannelKind.Text,
    2: ChannelKind.Voice,
    4: ChannelKind.Category,
    5: ChannelKind.Text,
    13: ChannelKind.Voice,
    15: ChannelKind.Forum,
    16: ChannelKind.Forum,
}

type Body = Record<string, unknown>

export interface RolePlan {
    sourceId: string
    body: Body
}

export interface ChannelPlan {
    sourceId: string
    parentSourceId: string | null
    overwrites: RawOverwrite[]
    tags: RawTag[]
    body: Body & { name: string; type: number; position: number }
}

export interface EmojiPlan {
    sourceId: string
    name: string
    url: string
}

export interface SoundPlan {
    name: string
    url: string
    volume: number
    emojiName: string | null
}

export interface ServerPlan {
    sourceId: string
    name: string
    iconUrl: string | null
    description: string | null
    everyonePermissions: string | null
    roles: RolePlan[]
    categories: ChannelPlan[]
    channels: ChannelPlan[]
    emojis: EmojiPlan[]
    sounds: SoundPlan[]
    settings: Body
    afkChannelSourceId: string | null
    systemChannelSourceId: string | null
    skipped: { roles: number; channels: number; emojis: number; sounds: number }
}

export interface RawOverwrite {
    id: string
    type: number | string
    allow?: string | number
    deny?: string | number
}

export interface RawTag {
    name: string
    moderated?: boolean
    emoji_id?: string | null
    emoji_name?: string | null
}

export interface RawSource {
    guild: any
    channels: any[]
    emojis: any[]
    sounds: any[]
}

export const createdAt = (id: string) =>
    Number(BigInt(id) >> BigInt(22)) + DiscordEpoch

function compareIds(a: string, b: string) {
    const left = BigInt(a)
    const right = BigInt(b)
    return left === right ? 0 : left < right ? -1 : 1
}

const defined = (body: Body): Body =>
    Object.fromEntries(
        Object.entries(body).filter(
            ([, value]) => value !== null && value !== undefined,
        ),
    )

const listOf = (value: unknown): any[] => (Array.isArray(value) ? value : [])

const roleBody = (role: any): Body => ({
    name: role.name,
    color: role.colors?.primary_color ?? role.color ?? 0,
    hoist: Boolean(role.hoist),
    mentionable: Boolean(role.mentionable),
    permissions: String(role.permissions ?? '0'),
})

function channelBody(channel: any): ChannelPlan['body'] | null {
    const type = KindByType[channel.type]
    if (type === undefined) return null

    const base = {
        name: String(channel.name),
        type,
        position: Number(channel.position) || 0,
    }
    if (type === ChannelKind.Category) return base

    if (type === ChannelKind.Voice)
        return {
            ...base,
            ...defined({
                bitrate: channel.bitrate
                    ? Math.min(channel.bitrate, MaxBitrate)
                    : null,
                user_limit: Math.min(channel.user_limit ?? 0, MaxUserLimit),
                nsfw: channel.nsfw,
                video_quality_mode: channel.video_quality_mode,
                rate_limit_per_user: channel.rate_limit_per_user,
            }),
        }

    const text = {
        topic: channel.topic,
        nsfw: channel.nsfw,
        rate_limit_per_user: channel.rate_limit_per_user,
        default_auto_archive_duration: channel.default_auto_archive_duration,
        default_thread_rate_limit_per_user:
            channel.default_thread_rate_limit_per_user,
    }
    if (type === ChannelKind.Text) return { ...base, ...defined(text) }

    const reaction = channel.default_reaction_emoji
    return {
        ...base,
        ...defined({
            ...text,
            default_sort_order: channel.default_sort_order,
            default_forum_layout: channel.default_forum_layout,
            default_reaction_emoji:
                reaction?.emoji_name && !reaction.emoji_id
                    ? { emoji_name: reaction.emoji_name }
                    : null,
            flags: Number(channel.flags) & RequireTagFlag || null,
        }),
    }
}

export const asTextChannel = ({
    name,
    position,
    topic,
    nsfw,
    rate_limit_per_user,
}: ChannelPlan['body']): Body => ({
    type: ChannelKind.Text,
    ...defined({
        name,
        position,
        topic:
            typeof topic === 'string' ? topic.slice(0, MaxTopicLength) : null,
        nsfw,
        rate_limit_per_user,
    }),
})

function planEmojis(raw: any[]) {
    const usable = raw.filter(
        emoji =>
            emoji?.id &&
            emoji.name &&
            !emoji.managed &&
            emoji.available !== false,
    )
    const pick = (animated: boolean) =>
        usable
            .filter(emoji => Boolean(emoji.animated) === animated)
            .slice(0, MaxEmojisPerKind)
            .map(
                (emoji): EmojiPlan => ({
                    sourceId: emoji.id,
                    name: emoji.name,
                    url: `${CdnBase}/emojis/${emoji.id}.${animated ? 'gif' : 'png'}?size=128`,
                }),
            )
    return [...pick(false), ...pick(true)]
}

const planSounds = (raw: any[]) =>
    raw
        .filter(
            sound => sound?.sound_id && sound.name && sound.available !== false,
        )
        .slice(0, MaxSounds)
        .map(
            (sound): SoundPlan => ({
                name: sound.name,
                url: `${CdnBase}/soundboard-sounds/${sound.sound_id}`,
                volume: Number(sound.volume ?? 1),
                emojiName: sound.emoji_id ? null : (sound.emoji_name ?? null),
            }),
        )

export function buildPlan({
    guild,
    channels,
    emojis,
    sounds,
}: RawSource): ServerPlan {
    const sourceRoles = listOf(guild.roles)
    const everyone = sourceRoles.find(role => role.id === guild.id)
    const copyable = sourceRoles.filter(
        role => role.id !== guild.id && !role.managed,
    )

    const entries: ChannelPlan[] = []
    let skippedChannels = 0
    for (const channel of channels) {
        const body = channelBody(channel)
        if (!body) {
            skippedChannels++
            continue
        }
        entries.push({
            sourceId: channel.id,
            parentSourceId: channel.parent_id ?? null,
            overwrites: listOf(channel.permission_overwrites),
            tags:
                body.type === ChannelKind.Forum
                    ? listOf(channel.available_tags)
                    : [],
            body,
        })
    }

    const byPosition = (a: ChannelPlan, b: ChannelPlan) =>
        a.body.position - b.body.position || compareIds(a.sourceId, b.sourceId)
    const isCategory = (entry: ChannelPlan) =>
        entry.body.type === ChannelKind.Category
    const categories = entries.filter(isCategory).sort(byPosition)
    const rankOf = new Map(
        categories.map((category, index) => [category.sourceId, index]),
    )
    const parentRank = (entry: ChannelPlan) =>
        rankOf.get(entry.parentSourceId ?? '') ?? -1
    const voiceRank = (entry: ChannelPlan) =>
        entry.body.type === ChannelKind.Voice ? 1 : 0

    const emojiPlans = planEmojis(emojis)
    const soundPlans = planSounds(sounds)

    return {
        sourceId: guild.id,
        name: guild.name,
        iconUrl: guild.icon
            ? `${CdnBase}/icons/${guild.id}/${guild.icon}.png?size=512`
            : null,
        description: guild.description || null,
        everyonePermissions: everyone
            ? String(everyone.permissions ?? '0')
            : null,
        roles: copyable
            .sort((a, b) => b.position - a.position || compareIds(a.id, b.id))
            .map(role => ({ sourceId: role.id, body: roleBody(role) })),
        categories,
        channels: entries
            .filter(entry => !isCategory(entry))
            .sort(
                (a, b) =>
                    parentRank(a) - parentRank(b) ||
                    voiceRank(a) - voiceRank(b) ||
                    byPosition(a, b),
            ),
        emojis: emojiPlans,
        sounds: soundPlans,
        settings: defined({
            verification_level: guild.verification_level,
            default_message_notifications: guild.default_message_notifications,
            explicit_content_filter: guild.explicit_content_filter,
            afk_timeout: guild.afk_timeout,
            system_channel_flags: guild.system_channel_flags,
            preferred_locale: guild.preferred_locale,
        }),
        afkChannelSourceId: guild.afk_channel_id ?? null,
        systemChannelSourceId: guild.system_channel_id ?? null,
        skipped: {
            roles: sourceRoles.length - copyable.length - (everyone ? 1 : 0),
            channels: skippedChannels,
            emojis: emojis.length - emojiPlans.length,
            sounds: sounds.length - soundPlans.length,
        },
    }
}

export const resolveOverwrites = (
    overwrites: RawOverwrite[],
    roles: ReadonlyMap<string, string>,
) =>
    overwrites
        .filter(
            overwrite =>
                Number(overwrite.type) === RoleOverwrite &&
                roles.has(overwrite.id),
        )
        .map(overwrite => ({
            id: roles.get(overwrite.id)!,
            type: RoleOverwrite,
            allow: String(overwrite.allow ?? '0'),
            deny: String(overwrite.deny ?? '0'),
        }))

export const resolveTags = (
    tags: RawTag[],
    emojis: ReadonlyMap<string, string>,
) =>
    tags.map(tag => {
        const emojiId = tag.emoji_id ? emojis.get(tag.emoji_id) : undefined
        return defined({
            name: tag.name,
            moderated: Boolean(tag.moderated),
            emoji_id: emojiId,
            emoji_name: tag.emoji_id ? null : tag.emoji_name,
        })
    })
