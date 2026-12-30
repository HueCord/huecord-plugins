import { onFluxEventDispatched, Stores } from '@huecord/discord/flux'
import { JsonStorageUpdateMode } from '@huecord/json-storage'
import { getModules } from '@huecord/modules/finders'
import { withName } from '@huecord/modules/finders/filters'
import { instead } from '@huecord/patcher'
import SettingsComponent from './settings'
import { DefaultSettings } from './shared'
import type { DiscordModules } from '@huecord/discord/types'
import type { Settings } from './shared'

interface BasicUser {
    id: string
}

interface BasicMessage {
    id: string
    authorId?: string
    channelId: string
    referencedMessage?: {
        state: number
        message?: BasicMessage
    }
}

interface MessageRow {
    type: number
    content?: MessageRow[]
    message?: BasicMessage
}

interface MessageStoreMessage {
    author?: BasicUser
    messageReference?: {
        message_id: string
    }
}

interface ChatManager {
    prototype: {
        createRow(row: MessageRow): void
    }
}

export default plugin<{ jsonStorage: Settings }>({
    jsonStorage: {
        load: true,
        default: DefaultSettings,
    },
    start({ cleanup, jsonStorage: storage, plugin }) {
        const getSettings = (): Settings => ({
            ...DefaultSettings,
            ...storage.cache,
        })

        const canHide = (userId?: string) => {
            if (!userId) return false

            const RelationshipStore =
                Stores.RelationshipStore as DiscordModules.Flux.Store<{
                    isIgnored(userId: string): boolean
                    isBlocked(userId: string): boolean
                }>

            const { blocked, ignored } = getSettings()

            return (
                (blocked && RelationshipStore.isBlocked(userId)) ||
                (ignored && RelationshipStore.isIgnored(userId))
            )
        }

        function patchChatManager(ChatManager: ChatManager) {
            instead(ChatManager.prototype, 'createRow', function (args, orig) {
                const [{ type, message, content }] = args

                switch (type) {
                    case 1: {
                        if (!message || !getSettings().replies) break
                        const { channelId, id, referencedMessage } = message

                        if (
                            referencedMessage?.state === 0 &&
                            canHide(referencedMessage.message?.authorId)
                        )
                            return

                        if (referencedMessage?.state === 1) {
                            const MessageStore =
                                Stores.MessageStore as DiscordModules.Flux.Store<{
                                    getMessage(
                                        channelId: string,
                                        messageId: string,
                                    ): MessageStoreMessage | undefined
                                }>

                            const referenceData = MessageStore.getMessage(
                                channelId,
                                id,
                            )?.messageReference

                            if (!referenceData) break

                            const reference = MessageStore.getMessage(
                                channelId,
                                referenceData.message_id,
                            )

                            if (
                                reference?.author &&
                                canHide(reference.author.id)
                            )
                                return
                        }

                        break
                    }
                    case 2:
                    case 6: {
                        if (canHide(content?.[0]?.message?.authorId)) return
                    }
                }

                return Reflect.apply(orig, this, args)
            })
        }

        cleanup(
            getModules(withName<ChatManager>('ChatManager'), patchChatManager),
            onFluxEventDispatched<{ userId?: string }>(
                'TYPING_START',
                payload =>
                    getSettings().typing && canHide(payload.userId)
                        ? undefined
                        : payload,
            ),
            storage.subscribe((_, mode) => {
                if (mode === JsonStorageUpdateMode.Load) return
                plugin.requireReload()
            }),
        )
    },
    stop({ plugin }) {
        plugin.requireReload()
    },
    SettingsComponent,
})
