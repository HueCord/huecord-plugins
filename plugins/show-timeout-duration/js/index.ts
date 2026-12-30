import { Tokens } from '@huecord/discord/common/tokens'
import { Stores } from '@huecord/discord/flux'
import { getModules } from '@huecord/modules/finders'
import { withName } from '@huecord/modules/finders/filters'
import { after } from '@huecord/patcher'
import { getErrorStack } from '@huecord/utils/error'
import { processColor } from 'react-native'
import { clearTimeoutEnds, putTimeoutEnds, setTimeoutColors } from './native'
import type { DiscordModules } from '@huecord/discord/types'

interface RowManager {
    prototype: {
        generate(row: unknown): MessageRow
    }
}

interface MessageRow {
    type?: number
    message?: {
        id: string
        guildId?: string | null
        authorId?: string
    }
}

const MessageRowType = 1

type ThemeStore = DiscordModules.Flux.Store<{ theme: string }>

function sendColors() {
    const theme = (Stores.ThemeStore as ThemeStore).theme
    const { colors, internal } = Tokens.default
    const argb = (token: unknown) =>
        processColor(internal.resolveSemanticColor(theme, token)) as number

    setTimeoutColors(
        argb(colors.TEXT_FEEDBACK_CRITICAL),
        argb(colors.ICON_FEEDBACK_CRITICAL),
    )
}

export default plugin({
    start({ cleanup, plugin }) {
        let watchingTheme = false
        const watchTheme = () => {
            if (watchingTheme) return
            watchingTheme = true

            const { ThemeStore } = Stores
            ThemeStore.addChangeListener(sendColors)
            cleanup(() => ThemeStore.removeChangeListener(sendColors))
            sendColors()
        }

        const timedOut = new Set<string>()

        cleanup(
            () => clearTimeoutEnds(),
            getModules(withName<RowManager>('RowManager'), ({ prototype }) => {
                cleanup(
                    after(prototype, 'generate', row => {
                        const message =
                            row?.type === MessageRowType ? row.message : null
                        if (!message?.guildId || !message.authorId) return row

                        const GuildMemberStore =
                            Stores.GuildMemberStore as DiscordModules.Flux.Store<{
                                getMember(
                                    guildId: string,
                                    userId: string,
                                ): {
                                    communicationDisabledUntil?: string | null
                                } | null
                            }>

                        try {
                            const until = Date.parse(
                                GuildMemberStore.getMember(
                                    message.guildId,
                                    message.authorId,
                                )?.communicationDisabledUntil ?? '',
                            )

                            if (until > Date.now()) {
                                watchTheme()
                                timedOut.add(message.id)
                                putTimeoutEnds({ [message.id]: until })
                            } else if (timedOut.delete(message.id)) {
                                putTimeoutEnds({ [message.id]: 0 })
                            }
                        } catch (e) {
                            plugin.reportError(
                                `Não foi possível obter o castigo de ${message.authorId}: ${getErrorStack(e)}`,
                            )
                        }

                        return row
                    }),
                )
            }),
        )
    },
})
