import { onFluxEventDispatched } from '@huecord/discord/flux'
import { getModules } from '@huecord/modules/finders'
import { withProps } from '@huecord/modules/finders/filters'
import { instead } from '@huecord/patcher'
import { cleanText } from './clean'
import SettingsComponent from './settings'
import { DefaultSettings } from './shared'
import type { Settings } from './shared'

interface ClipboardModule {
    setString: (text: string) => void
}

interface MessagesModule {
    receiveMessage: (...args: unknown[]) => unknown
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
            getModules(
                withProps('useClipboard'),
                module => {
                    const Clipboard = (
                        module as unknown as { default?: ClipboardModule }
                    ).default
                    if (typeof Clipboard?.setString !== 'function') return

                    cleanup(
                        instead(Clipboard, 'setString', function (args, orig) {
                            if (
                                jsonStorage.cache?.enabled &&
                                jsonStorage.cache?.cleanOnCopy
                            )
                                args[0] = cleanString(args[0]) as string
                            return Reflect.apply(orig, this, args)
                        }),
                    )
                },
                { returnNamespace: true },
            ),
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
                withProps<MessagesModule>('sendMessage', 'receiveMessage'),
                messages => {
                    cleanup(
                        instead(messages, 'sendMessage', function (args, orig) {
                            if (jsonStorage.cache?.enabled)
                                args[1] = cleanMessage(args[1])
                            return Reflect.apply(orig, this, args)
                        }),
                        instead(messages, 'editMessage', function (args, orig) {
                            if (jsonStorage.cache?.enabled)
                                args[2] = cleanMessage(args[2])
                            return Reflect.apply(orig, this, args)
                        }),
                    )
                },
            ),
        )
    },
    SettingsComponent,
})
