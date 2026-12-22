import { onFluxEventDispatched } from '@huecord/discord/flux'
import { Clipboard } from '@huecord/externals/react-native-clipboard'
import { getModules } from '@huecord/modules/finders'
import { withName } from '@huecord/modules/finders/filters'
import { instead } from '@huecord/patcher'
import { cleanText } from './clean'
import SettingsComponent from './settings'
import { DefaultSettings } from './shared'
import type { Settings } from './shared'

interface MessagesModule {
    sendMessage: (...args: unknown[]) => unknown
    editMessage: (...args: unknown[]) => unknown
}

const cleanString = (value: unknown) =>
    typeof value === 'string' ? cleanText(value) : value

function cleanMessage(message: unknown) {
    const content = (message as { content?: unknown } | undefined)?.content
    return typeof content === 'string'
        ? { ...(message as object), content: cleanText(content) }
        : message
}

export default plugin<{ jsonStorage: Settings }>({
    jsonStorage: {
        load: true,
        default: DefaultSettings,
    },
    start({ cleanup, jsonStorage }) {
        cleanup(
            instead(Clipboard, 'setString', (args, orig) => {
                if (
                    jsonStorage.cache?.enabled &&
                    jsonStorage.cache?.cleanOnCopy
                ) {
                    args[0] = cleanString(args[0])
                }
                return orig(...args)
            }),
        )

        cleanup(
            onFluxEventDispatched('MESSAGE_CREATE', evt => {
                if (!jsonStorage.cache?.enabled) return evt
                const msg = evt?.message
                if (msg?.content) msg.content = cleanString(msg.content)
                return evt
            }),
        )

        cleanup(
            getModules(
                withName<MessagesModule>('Messages'),
                mod => {
                    const module = mod as { default: MessagesModule }
                    cleanup(
                        instead(module.default, 'sendMessage', (args, orig) => {
                            if (jsonStorage.cache?.enabled)
                                args[1] = cleanMessage(args[1])
                            return orig(...args)
                        }),
                    )
                    cleanup(
                        instead(module.default, 'editMessage', (args, orig) => {
                            if (jsonStorage.cache?.enabled)
                                args[2] = cleanMessage(args[2])
                            return orig(...args)
                        }),
                    )
                },
                { returnNamespace: true },
            ),
        )
    },
    SettingsComponent,
})
