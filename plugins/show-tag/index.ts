import { Stores } from '@huecord/discord/flux'
import { getModules } from '@huecord/modules/finders'
import { withName } from '@huecord/modules/finders/filters'
import { after } from '@huecord/patcher'
import { getErrorStack } from '@huecord/utils/error'
import SettingsComponent from './settings'
import { DefaultSettings } from './shared'
import type { DiscordModules } from '@huecord/discord/types'
import type { Settings } from './shared'

interface RowManager {
    prototype: {
        generate(row: unknown): MessageRow
    }
}

interface MessageRow {
    type?: number
    message?: RowMessage
}

interface RowMessage {
    username?: string
    authorId?: string
    referencedMessage?: { message?: RowMessage }
}

interface User {
    username: string
    discriminator: string
    bot?: boolean
}

const MessageRowType = 1

const ZWSP = '​'

export default plugin<{ jsonStorage: Settings }>({
    jsonStorage: {
        load: true,
        default: DefaultSettings,
    },
    start({ cleanup, jsonStorage, plugin }) {
        if (plugin.startedLate) {
            plugin.requireReload()
            return
        }

        const rename = (message: RowMessage): RowMessage => {
            const UserStore = Stores.UserStore as DiscordModules.Flux.Store<{
                getUser(id: string): User | undefined
            }>
            const user = message.authorId && UserStore.getUser(message.authorId)
            if (!user || (user.bot && user.discriminator === '0000'))
                return message
            if (message.username == null) return message

            const at = message.username.startsWith('@') ? '@' : ''
            const shown = message.username.slice(at.length)
            const onlyUsername =
                jsonStorage.cache?.onlyUsername ?? DefaultSettings.onlyUsername

            return {
                ...message,
                username: at + formatName(shown, user, onlyUsername),
            }
        }

        cleanup(
            getModules(withName<RowManager>('RowManager'), ({ prototype }) => {
                cleanup(
                    after(prototype, 'generate', row => {
                        if (row?.type !== MessageRowType || !row.message)
                            return row

                        try {
                            let message = rename(row.message)

                            const referenced = message.referencedMessage
                            if (referenced?.message) {
                                const reply = rename(referenced.message)
                                if (reply !== referenced.message)
                                    message = {
                                        ...message,
                                        referencedMessage: {
                                            ...referenced,
                                            message: reply,
                                        },
                                    }
                            }

                            return message === row.message
                                ? row
                                : { ...row, message }
                        } catch (e) {
                            plugin.reportError(
                                `Não foi possível adicionar os nomes de usuário: ${getErrorStack(e)}`,
                            )
                            return row
                        }
                    }),
                )
            }),
        )
    },
    SettingsComponent,
})

function formatName(shown: string, user: User, onlyUsername: boolean) {
    if (onlyUsername) return ZWSP + user.username

    if (user.discriminator === '0') {
        if (shown.toLowerCase() === user.username) return shown
        return `${shown} (@${user.username})`
    }

    if (shown !== user.username)
        return `${shown} (${user.username}#${user.discriminator})`
    return `${shown}#${user.discriminator}`
}
