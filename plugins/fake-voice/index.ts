import { getModuleWithImportedPath } from '@huecord/discord/utils/modules/finders'
import { after } from '@huecord/patcher'
import SettingsComponent from './settings'
import { DefaultSettings, disguise } from './voice'
import type { LocalVoiceState, Settings } from './voice'

interface SidebarApi {
    addButton(button: {
        id: string
        icon: string
        label: string
        order?: number
        onPress(): void
    }): () => void
    openSettings(pluginId: string): void
}

interface GatewayModule {
    localVoiceState?: LocalVoiceState
}

const GatewayPath = 'modules/gateway/GatewaySocketSingleton.tsx'

export default plugin<{ jsonStorage: Settings }>({
    jsonStorage: {
        load: true,
        default: DefaultSettings,
    },
    start(api) {
        const { cleanup, jsonStorage, plugin } = api
        const { sidebar } = api as unknown as { sidebar: SidebarApi }

        cleanup(
            sidebar.addButton({
                id: 'fake-voice',
                icon: 'MicrophoneSlashIcon',
                label: 'Fake Voice',
                order: 50,
                onPress: () => sidebar.openSettings(plugin.manifest.id),
            }),
            getModuleWithImportedPath<GatewayModule>(
                GatewayPath,
                ({ localVoiceState: voice }) => {
                    if (typeof voice?.getNextState !== 'function')
                        return plugin.reportError(
                            'Não foi possível encontrar o estado de voz do Discord',
                        )

                    const sync = () => {
                        try {
                            voice.update()
                        } catch (error) {
                            plugin.reportError(error)
                        }
                    }
                    const restore = after(
                        Object.getPrototypeOf(voice) as LocalVoiceState,
                        'getNextState',
                        state =>
                            disguise(state, {
                                ...DefaultSettings,
                                ...jsonStorage.cache,
                            }),
                    )
                    const unsubscribe = jsonStorage.subscribe(sync)

                    sync()
                    cleanup(() => {
                        unsubscribe()
                        restore()
                        sync()
                    })
                },
            ),
        )
    },
    SettingsComponent,
})
