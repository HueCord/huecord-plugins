import { getErrorStack } from '@huecord/utils/error'
import { patchMentions } from './patches/mentions'
import { patchReactions } from './patches/reactions'
import { patchTyping } from './patches/typing'
import { patchVoice } from './patches/voice'
import SettingsComponent from './settings'
import { DefaultSettings } from './shared'
import type { PatchContext } from './patches/context'
import type { Settings } from './shared'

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

        const context: PatchContext = {
            cleanup,
            enabled: place =>
                jsonStorage.cache?.[place] ?? DefaultSettings[place],
            report: (place, error) =>
                plugin.reportError(
                    `Não foi possível pintar ${place}: ${getErrorStack(error)}`,
                ),
        }

        patchMentions(context)
        patchTyping(context)
        patchVoice(context)
        patchReactions(context)
    },
    SettingsComponent,
})
