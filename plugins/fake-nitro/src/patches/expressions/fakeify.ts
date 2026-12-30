import { Stores } from '@huecord/discord/flux'
import { getModuleWithImportedPath } from '@huecord/discord/utils/modules/finders'
import { getModules } from '@huecord/modules/finders'
import { withProps } from '@huecord/modules/finders/filters'
import { instead } from '@huecord/patcher'
import { canActuallyUse, ProductCatalog } from '../..'
import { promptNoPermissionsContinueAnyway } from '../../components/NoPermissionsAlert'
import { promptUnsupportedStickerAlert as showUnsupportedStickerAlert } from '../../components/UnsupportedStickerAlert'
import type { DiscordModules } from '@huecord/discord/types'
import type { FC, MemoExoticComponent } from 'react'
import type { FakeNitroPluginContext } from '../..'
import type {
    BasicChannel,
    BasicEmoji,
    BasicMessageData,
    BasicSticker,
    EmojiConstants,
    EmojiPickerList,
    EmojiUtils,
} from './types'

const EMBED_LINKS = 1n << 14n
const USE_EXTERNAL_STICKERS = 1n << 37n

let EmojiUtilsModule!: EmojiUtils

export default function fakeifyExpressions(api: FakeNitroPluginContext) {
    patchEmojiPicker(api)
    patchSendAndEditMessages(api)
}

function patchEmojiPicker({
    cleanup,
    plugin,
    unscoped: {
        discord: {
            utils: {
                modules: {
                    finders: { lookupModuleWithImportedPath },
                },
            },
        },
        modules: {
            finders: {
                getModules,
                filters: { withProps },
            },
        },
        patcher: { before },
    },
}: FakeNitroPluginContext) {
    cleanup(
        getModules(withProps<EmojiUtils>('countEmoji'), exports => {
            EmojiUtilsModule = exports

            const [EmojiConstants] =
                lookupModuleWithImportedPath<EmojiConstants>(
                    'modules/emojis/EmojiConstants.tsx',
                )

            if (!EmojiConstants) {
                plugin.reportError(
                    'Não foi possível encontrar o módulo EmojiConstants',
                )
                plugin.disable()
                return
            }

            const ALLOWED_INTENTIONS = new Set([
                EmojiConstants.EmojiIntention.CHAT,
                EmojiConstants.EmojiIntention.AUTO_SUGGESTION,
            ])

            cleanup(
                instead(
                    exports.default,
                    'getEmojiUnavailableReason',
                    function (args, orig) {
                        const [{ intention, bypass }] = args

                        if (ALLOWED_INTENTIONS.has(intention) && !bypass)
                            return null

                        return orig.apply(this, args)
                    },
                ),
                getModuleWithImportedPath(
                    'modules/emoji_picker/native/components/EmojiPickerList.tsx',
                    (EmojiPickerListModule: {
                        default: MemoExoticComponent<EmojiPickerList>
                    }) => {
                        const emptySet = new Set<string>()

                        cleanup(
                            before(
                                EmojiPickerListModule.default,
                                'type',
                                args => {
                                    const [props] = args

                                    const isPickingForChat =
                                        ALLOWED_INTENTIONS.has(
                                            props.emojiPickerIntention,
                                        )

                                    if (isPickingForChat) {
                                        for (const cat of props.categories) {
                                            if ('emojisDisabled' in cat) {
                                                cat.emojisDisabled = emptySet
                                                cat.isNitroLocked = false
                                            }
                                        }
                                    }

                                    return args
                                },
                            ),
                        )
                    },
                ),
                getModuleWithImportedPath<{
                    default: FC<{ stickers: BasicSticker[] }>
                }>(
                    'modules/stickers/native/StickerPickerListRow.tsx',
                    StickerPickerListRowModule => {
                        cleanup(
                            before(
                                StickerPickerListRowModule,
                                'default',
                                args => {
                                    const [props] = args

                                    props.stickers = props.stickers.map(
                                        sticker => ({
                                            ...sticker,
                                            available: true,
                                        }),
                                    )

                                    return args
                                },
                            ),
                        )
                    },
                ),
            )
        }),
    )
}

function patchSendAndEditMessages({
    cleanup,
    jsonStorage: storage,
}: FakeNitroPluginContext) {
    cleanup(
        getModules(
            withProps<{
                sendMessage: (
                    channelId: string,
                    data: BasicMessageData,
                    _: unknown,
                    extraData: object,
                ) => Promise<any>
                editMessage: (
                    channelId: string,
                    _: unknown,
                    data: BasicMessageData,
                ) => Promise<any>
                sendStickers: (
                    channelId: string,
                    stickerIds: string[],
                    _: unknown,
                    extraData: object,
                ) => Promise<any>
            }>('sendMessage'),
            MessageActionCreators => {
                const getPermissionStore = () =>
                    Stores.PermissionStore as DiscordModules.Flux.Store<{
                        can: (perm: bigint, channel: BasicChannel) => boolean
                    }>

                const getChannelStore = () =>
                    Stores.ChannelStore as DiscordModules.Flux.Store<{
                        getChannel: (id: string) => BasicChannel | undefined
                    }>

                const getStickersStore = () =>
                    Stores.StickersStore as DiscordModules.Flux.Store<{
                        getStickerById(id: string): BasicSticker | undefined
                    }>

                async function patchSendOrEditArgs(
                    channelId: string,
                    data: BasicMessageData,
                ) {
                    const settings = await storage.get()
                    const channel = getChannelStore().getChannel(channelId)

                    const canEmbedLinks =
                        channel &&
                        (channel.isPrivate() ||
                            getPermissionStore().can(EMBED_LINKS, channel))

                    let bypassed = false

                    function replaceEmoji(emoji: BasicEmoji) {
                        const link = buildEmojiUrl(
                            emoji,
                            settings.expressions.emojis.size,
                        )

                        data.content = data.content.replace(
                            buildEmojiString(emoji),
                            linkWithConfig(
                                link,
                                emoji.name,
                                settings.expressions.hyperlink,
                            ),
                        )
                    }

                    if (data.invalidEmojis?.length) {
                        bypassed = true

                        for (const emoji of data.invalidEmojis) {
                            replaceEmoji(emoji)
                        }

                        data.invalidEmojis = []
                    }

                    if (data.validNonShortcutEmojis?.length) {
                        const bypassedEmojis = new Set<BasicEmoji>()

                        for (const emoji of data.validNonShortcutEmojis) {
                            const unavailableReason =
                                EmojiUtilsModule.default.getEmojiUnavailableReason(
                                    // @ts-expect-error: We don't need the intention prop really
                                    {
                                        channel,
                                        emoji,
                                        bypass: true,
                                    },
                                )

                            if (unavailableReason === null) continue

                            bypassedEmojis.add(emoji)
                            replaceEmoji(emoji)
                        }

                        data.validNonShortcutEmojis =
                            data.validNonShortcutEmojis.filter(
                                e => !bypassedEmojis.has(e),
                            )

                        bypassed ||= bypassedEmojis.size > 0
                    }

                    if (
                        bypassed &&
                        settings.expressions.checkPermission &&
                        !canEmbedLinks &&
                        !(await promptNoPermissionsContinueAnyway())
                    ) {
                        throw new Error('Nitro falso: cancelado pelo usuário')
                    }
                }

                cleanup(
                    instead(
                        MessageActionCreators,
                        'sendMessage',
                        async function patchSendMessage(args, orig) {
                            const settings = await storage.get()
                            if (settings.expressions.emojis.size)
                                await patchSendOrEditArgs(args[0], args[1])
                            return orig.apply(this, args)
                        },
                    ),
                    instead(
                        MessageActionCreators,
                        'editMessage',
                        async function patchEditMessage(args, orig) {
                            const settings = await storage.get()
                            if (settings.expressions.emojis.size)
                                await patchSendOrEditArgs(args[0], args[2])
                            return orig.apply(this, args)
                        },
                    ),
                    instead(
                        MessageActionCreators,
                        'sendStickers',
                        async function (args, original) {
                            const settings = await storage.get()
                            if (!settings.expressions.stickers.size)
                                return await original.apply(this, args)

                            const [channelId, stickerIds, _, extra] = args
                            const channel =
                                getChannelStore().getChannel(channelId)

                            if (!channel) return

                            const isPrivateChannel = channel.isPrivate()

                            const canUseExternalStickers =
                                canActuallyUse(
                                    ProductCatalog.STICKERS_EVERYWHERE,
                                ) &&
                                (isPrivateChannel ||
                                    getPermissionStore().can(
                                        USE_EXTERNAL_STICKERS,
                                        channel,
                                    ))

                            const canEmbedLinks =
                                isPrivateChannel ||
                                getPermissionStore().can(EMBED_LINKS, channel)

                            const stickers = stickerIds
                                .map(id => {
                                    const sticker =
                                        getStickersStore().getStickerById(id)

                                    if (
                                        !sticker ||
                                        'pack_id' in sticker ||
                                        (sticker.available &&
                                            (canUseExternalStickers ||
                                                sticker.guild_id ===
                                                    channel?.guild_id))
                                    )
                                        return undefined

                                    const link = buildStickerUrl(
                                        sticker,
                                        settings.expressions.stickers.size,
                                    )

                                    return linkWithConfig(
                                        link,
                                        sticker.name,
                                        settings.expressions.hyperlink,
                                    )
                                })
                                .filter(Boolean)

                            if (stickers.length) {
                                if (
                                    !canEmbedLinks &&
                                    settings.expressions.checkPermission &&
                                    !(await promptNoPermissionsContinueAnyway())
                                ) {
                                    throw new Error(
                                        'Nitro falso: cancelado pelo usuário',
                                    )
                                }

                                return await MessageActionCreators.sendMessage(
                                    channelId,
                                    {
                                        content: stickers.join(' '),
                                    },
                                    _,
                                    extra,
                                )
                            }

                            return await original.apply(this, args)
                        },
                    ),
                )
            },
        ),
    )
}

function buildEmojiString(emoji: BasicEmoji) {
    return `<${emoji.animated ? 'a' : ''}:${emoji.name.replace(/~\d+$/, '')}:${emoji.id}>`
}

function buildEmojiUrl(emoji: BasicEmoji, size: number) {
    return `https://cdn.discordapp.com/emojis/${emoji.id}.webp?size=${size}&name=${encodeURIComponent(emoji.name)}${emoji.animated ? '&animated=true' : ''}`
}

function buildStickerUrl(sticker: BasicSticker, size: number) {
    return `https://media.discordapp.net/stickers/${sticker.id}.${stickerFormatTypeToExtension(sticker.format_type)}?size=${size}&name=${encodeURIComponent(sticker.name)}`
}

function stickerFormatTypeToExtension(formatType: number) {
    switch (formatType) {
        case 1:
        case 2:
            return 'png'
        case 3:
            showUnsupportedStickerAlert()
            throw new Error('Nitro falso: figurinhas Lottie não são suportadas')
        case 4:
            return 'gif'
    }
}

function linkWithConfig(
    link: string,
    name: string,
    config: 'invisible' | 'name' | false,
) {
    switch (config) {
        case 'invisible':
            return `[⠀](${link})`
        case 'name':
            return `[${name}](${link})`
        default:
            return link
    }
}
