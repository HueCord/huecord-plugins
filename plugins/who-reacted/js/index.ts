import { AssetsRegistry } from '@huecord/assets'
import { Stores } from '@huecord/discord/flux'
import { getModules } from '@huecord/modules/finders'
import { withName, withProps } from '@huecord/modules/finders/filters'
import { after } from '@huecord/patcher'
import { getErrorStack } from '@huecord/utils/error'
import { clearAvatars, getShownReactionKeys, putAvatars } from './native'
import SettingsComponent from './settings'
import { DefaultSettings } from './shared'
import type { DiscordModules } from '@huecord/discord/types'
import type { Avatars } from './native'
import type { Settings } from './shared'

interface RowManager {
    prototype: {
        generate(row: unknown): MessageRow
    }
}

interface MessageRow {
    type?: number
    message?: {
        id: string
        channelId: string
        reactions?: RowReaction[]
    }
}

interface RowReaction {
    count: number
    burst_count: number
    emoji: ReactionEmoji
}

interface ReactionEmoji {
    id: string | null
    name: string
}

interface ApiUser {
    id: string
    avatar: string | null
}

interface HTTP {
    get(options: {
        url: string
        query?: Record<string, unknown>
        oldFormErrors?: boolean
        signal?: AbortSignal
    }): Promise<{ body: ApiUser[] }>
}

interface AvatarUtils {
    getUserAvatarURL(user: ApiUser, canAnimate: boolean, size: number): unknown
}

interface Constants {
    Endpoints: {
        REACTIONS(channelId: string, messageId: string, emoji: string): string
    }
}

interface Reaction {
    key: string
    channelId: string
    messageId: string
    emoji: ReactionEmoji
    type: ReactionType
    count: number
}

interface Reactors {
    count: number
    avatars: string[]
}

enum ReactionType {
    Normal = 0,
    Burst = 1,
}

const MessageRowType = 1
const MaxAvatars = 5
const AvatarSize = 18

const RequestInterval = 250
const IdleInterval = 500
const MaxPending = 1000
const MaxCached = 2000

const ResourcePrefix = 'res:'

export default plugin<{ jsonStorage: Settings }>({
    jsonStorage: {
        load: true,
        default: DefaultSettings,
    },
    start({ cleanup, jsonStorage, plugin }) {
        let HTTP: HTTP | undefined
        let AvatarUtils: AvatarUtils | undefined
        let Endpoints: Constants['Endpoints'] | undefined

        const reactors = new Map<string, Reactors>()
        const pending = new Map<string, Reaction>()
        let inFlight: AbortController | undefined
        let running = false
        let stopped = false

        function avatarUrl(user: ApiUser) {
            const source = AvatarUtils!.getUserAvatarURL(
                user,
                false,
                AvatarSize,
            )
            if (typeof source === 'string') return source
            if (typeof source === 'number')
                return (
                    ResourcePrefix +
                    androidResourceName(AssetsRegistry.getAssetByID(source))
                )

            throw new Error(
                `Fonte de avatar desconhecida para ${user.id}: ${JSON.stringify(source)}`,
            )
        }

        function needsFetch({ key, count }: Reaction) {
            const known = reactors.get(key)
            if (!known) return true
            if (known.count === count) return false

            if (count < known.count || known.avatars.length < MaxAvatars)
                return true

            known.count = count
            return false
        }

        function enqueue(reaction: Reaction) {
            pending.set(reaction.key, reaction)
            if (pending.size > MaxPending)
                pending.delete(newest(pending.values(), compareSnowflakes)!.key)

            if (!running) void processQueue()
        }

        function nextReaction() {
            return newest(
                getShownReactionKeys()
                    .map(key => pending.get(key))
                    .filter(reaction => reaction !== undefined),
            )
        }

        async function processQueue() {
            running = true

            while (pending.size && !stopped) {
                const reaction = nextReaction()
                if (!reaction) {
                    await sleep(IdleInterval)
                    continue
                }

                pending.delete(reaction.key)
                if (!needsFetch(reaction)) continue

                const controller = (inFlight = new AbortController())
                const watcher = setInterval(() => {
                    if (!getShownReactionKeys().includes(reaction.key))
                        controller.abort()
                }, IdleInterval)

                try {
                    await fetchReactors(reaction, controller.signal)
                } catch (e) {
                    if ((e as { code?: string })?.code === 'ABORTED') {
                        if (!stopped && !pending.has(reaction.key))
                            pending.set(reaction.key, reaction)
                        continue
                    }

                    store(reaction.key, { count: reaction.count, avatars: [] })
                } finally {
                    clearInterval(watcher)
                    inFlight = undefined
                }

                await sleep(RequestInterval)
            }

            running = false
        }

        async function fetchReactors(reaction: Reaction, signal: AbortSignal) {
            const { channelId, messageId, emoji, type, key, count } = reaction
            const { body } = await HTTP!.get({
                url: Endpoints!.REACTIONS(
                    channelId,
                    messageId,
                    emoji.id ? `${emoji.name}:${emoji.id}` : emoji.name,
                ),
                query: { limit: MaxAvatars, type },
                oldFormErrors: true,
                signal,
            })

            if (stopped) return

            const avatars = body.slice(0, MaxAvatars).map(avatarUrl)
            store(key, { count, avatars })
            putAvatars({ [key]: avatars })
        }

        function useDiscordReactors(reaction: Reaction) {
            const known = reactors.get(reaction.key)
            if (known?.count === reaction.count) return

            const MessageReactionsStore =
                Stores.MessageReactionsStore as DiscordModules.Flux.Store<{
                    getReactions(
                        channelId: string,
                        messageId: string,
                        emoji: ReactionEmoji,
                        limit: number,
                        type: ReactionType,
                    ): Map<string, ApiUser> | undefined
                }>

            const users = MessageReactionsStore.getReactions(
                reaction.channelId,
                reaction.messageId,
                reaction.emoji,
                MaxAvatars,
                reaction.type,
            )
            if (!users || users.size < Math.min(reaction.count, MaxAvatars))
                return

            const avatars = [...users.values()]
                .slice(0, MaxAvatars)
                .map(avatarUrl)
            store(reaction.key, { count: reaction.count, avatars })
        }

        function store(key: string, value: Reactors) {
            reactors.delete(key)
            reactors.set(key, value)
            if (reactors.size > MaxCached)
                reactors.delete(reactors.keys().next().value!)
        }

        function handleRow(message: NonNullable<MessageRow['message']>) {
            const avatars: Avatars = {}

            for (const reaction of message.reactions!) {
                const counts = [
                    [ReactionType.Normal, reaction.count],
                    [ReactionType.Burst, reaction.burst_count],
                ] as const

                for (const [type, count] of counts) {
                    if (!count) continue

                    const target: Reaction = {
                        key: reactionKey(message.id, reaction.emoji, type),
                        channelId: message.channelId,
                        messageId: message.id,
                        emoji: {
                            id: reaction.emoji.id,
                            name: reaction.emoji.name,
                        },
                        type,
                        count,
                    }

                    useDiscordReactors(target)
                    if (needsFetch(target)) enqueue(target)

                    const known = reactors.get(target.key)
                    if (known) avatars[target.key] = known.avatars
                }
            }

            if (Object.keys(avatars).length) putAvatars(avatars)
        }

        cleanup(
            () => {
                stopped = true
                inFlight?.abort()
                pending.clear()
                clearAvatars()
            },
            getModules(withProps<{ HTTP: HTTP }>('HTTP'), exports => {
                HTTP = exports.HTTP
            }),
            getModules(withProps<AvatarUtils>('getUserAvatarURL'), exports => {
                AvatarUtils = exports
            }),
            getModules(withProps<Constants>('Endpoints'), exports => {
                Endpoints = exports.Endpoints
            }),
            getModules(withName<RowManager>('RowManager'), ({ prototype }) => {
                cleanup(
                    after(prototype, 'generate', row => {
                        const maxReactions =
                            (jsonStorage.cache as Settings | undefined)
                                ?.maxReactions ?? DefaultSettings.maxReactions

                        if (
                            row?.type !== MessageRowType ||
                            !row.message?.reactions?.length ||
                            row.message.reactions.length > maxReactions ||
                            !HTTP ||
                            !AvatarUtils ||
                            !Endpoints
                        )
                            return row

                        try {
                            handleRow(row.message)
                        } catch (e) {
                            plugin.reportError(
                                `Não foi possível adicionar quem reagiu: ${getErrorStack(e)}`,
                            )
                        }

                        return row
                    }),
                )
            }),
        )
    },
    SettingsComponent,
})

function reactionKey(
    messageId: string,
    emoji: ReactionEmoji,
    type: ReactionType,
) {
    return `${messageId}:${emoji.id ?? emoji.name}:${type}`
}

function androidResourceName({
    httpServerLocation = '',
    name,
}: {
    httpServerLocation?: string
    name: string
}) {
    return `${httpServerLocation.replace(/^\//, '')}/${name}`
        .toLowerCase()
        .replace(/\//g, '_')
        .replace(/[^a-z0-9_]/g, '')
        .replace(/^(?:assets|assetsunstable_path)_/, '')
}

function newest(
    reactions: Iterable<Reaction>,
    compare = (a: string, b: string) => compareSnowflakes(b, a),
) {
    let result: Reaction | undefined
    for (const reaction of reactions)
        if (!result || compare(reaction.messageId, result.messageId) < 0)
            result = reaction
    return result
}

function compareSnowflakes(a: string, b: string) {
    return a.length - b.length || (a < b ? -1 : a > b ? 1 : 0)
}

function sleep(ms: number) {
    return new Promise<void>(resolve => setTimeout(resolve, ms))
}
