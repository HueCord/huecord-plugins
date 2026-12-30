import { getStore } from '@huecord/discord/flux'
import { getModuleWithImportedPath } from '@huecord/discord/utils/modules/finders'
import { getErrorStack } from '@huecord/utils/error'
import {
    customStatusOf,
    DefaultSettings,
    isDue,
    nextIndex,
    usablePhrases,
} from './rotation'
import SettingsComponent from './settings'
import type { CustomStatus, Settings } from './rotation'

interface UserSettingsActionCreators {
    updateAsync(
        group: 'status',
        update: (status: { customStatus?: CustomStatus }) => void,
        delaySeconds: number,
    ): unknown
}

interface UserSettingsActionCreatorsModule {
    PreloadedUserSettingsActionCreators?: UserSettingsActionCreators
}

interface ConnectionStore {
    isConnected(): boolean
}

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

const CheckEveryMs = 30_000
const EditGraceMs = 20_000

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
                id: 'rotating-status',
                icon: 'RetryIcon',
                label: 'Status rotativo',
                order: 40,
                onPress: () => sidebar.openSettings(plugin.manifest.id),
            }),
        )

        let actions: UserSettingsActionCreators | undefined
        let connection: ConnectionStore | undefined
        let quietUntil = 0

        const rotate = () => {
            const settings = { ...DefaultSettings, ...jsonStorage.cache }
            const phrases = usablePhrases(settings.phrases)
            const now = Date.now()

            if (
                !actions ||
                !connection?.isConnected() ||
                now < quietUntil ||
                settings.paused ||
                !phrases.length ||
                !isDue(settings.lastChangedAt, settings.intervalMinutes, now)
            )
                return

            const index = nextIndex(
                settings.lastIndex,
                phrases.length,
                settings.order,
            )
            const customStatus = customStatusOf(phrases[index]!, now)

            jsonStorage.set({ lastIndex: index, lastChangedAt: now })
            Promise.resolve()
                .then(() =>
                    actions!.updateAsync(
                        'status',
                        status => {
                            status.customStatus = customStatus
                        },
                        0,
                    ),
                )
                .catch(e =>
                    plugin.reportError(
                        `Não foi possível trocar o status: ${getErrorStack(e)}`,
                    ),
                )
        }

        const timer = setInterval(rotate, CheckEveryMs)

        cleanup(
            () => clearInterval(timer),
            jsonStorage.subscribe(() => {
                quietUntil = Date.now() + EditGraceMs
            }),
            getStore<ConnectionStore>('GatewayConnectionStore', store => {
                connection = store
            }),
            getModuleWithImportedPath<UserSettingsActionCreatorsModule>(
                'modules/user_settings/UserSettingsProtoActionCreators.tsx',
                module => {
                    actions = module.PreloadedUserSettingsActionCreators
                    if (actions) rotate()
                    else
                        plugin.reportError(
                            'Não foi possível encontrar as configurações de status do Discord',
                        )
                },
            ),
        )
    },
    SettingsComponent,
})
