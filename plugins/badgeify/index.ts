import { ToastActionCreators } from '@huecord/discord/actions'
import { Dispatcher } from '@huecord/discord/common/flux'
import { getStore, Stores } from '@huecord/discord/flux'
import { lookupModule } from '@huecord/modules/finders'
import { withProps } from '@huecord/modules/finders/filters'
import { createController, DefaultSettings } from './controller'
import { createDiscordApi } from './discord'
import { createUuid } from './events'
import { createCatalog } from './games'
import { instance } from './instance'
import Screen from './ui/Screen'
import type { Settings } from './controller'
import type { NativeHttp } from './discord'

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

type AuthenticationStore = { getToken(): string | null | undefined }
type UserStore = { getCurrentUser(): { id: string } | undefined }

const ConnectedDelayMs = 5000

let http: NativeHttp | undefined

function nativeHttp() {
    http ??= (
        lookupModule(withProps('HTTP', 'post'))[0] as
            | { HTTP: NativeHttp }
            | undefined
    )?.HTTP
    if (!http) throw new Error('Módulo HTTP do Discord não encontrado')
    return http
}

export default plugin<{ jsonStorage: Settings }>({
    jsonStorage: {
        load: true,
        default: DefaultSettings,
    },
    start(api) {
        const { cleanup, jsonStorage, plugin } = api
        let users: UserStore | undefined
        cleanup(
            getStore<UserStore>('UserStore', store => {
                users = store
            }),
        )

        const directFetch: typeof fetch = (input, init) => fetch(input, init)

        const controller = createController({
            api: createDiscordApi({
                http: nativeHttp,
                token: () =>
                    (
                        Stores.AuthenticationStore as unknown as
                            | AuthenticationStore
                            | undefined
                    )?.getToken(),
                fetch: directFetch,
            }),
            catalog: createCatalog(directFetch),
            settings: () => ({ ...DefaultSettings, ...jsonStorage.cache }),
            save: settings => void jsonStorage.set(settings, true),
            userId: () => users?.getCurrentUser()?.id,
            uuid: createUuid(Math.random),
            now: Date.now,
            sleep: ms => new Promise(resolve => setTimeout(resolve, ms)),
            later: (run, ms) => {
                const timer = setTimeout(run, ms)
                return () => clearTimeout(timer)
            },
            notify: (text, variant) =>
                ToastActionCreators.open('BADGEIFY', { text, variant }),
        })
        instance.controller = controller

        let connecting: ReturnType<typeof setTimeout> | undefined
        const resumeSoon = () => {
            clearTimeout(connecting)
            connecting = setTimeout(
                () => void jsonStorage.get().then(controller.resume),
                ConnectedDelayMs,
            )
        }
        const loggedOut = () => controller.loggedOut()
        Dispatcher.subscribe('CONNECTION_OPEN', resumeSoon)
        Dispatcher.subscribe('LOGOUT', loggedOut)
        resumeSoon()

        const { sidebar } = api as unknown as { sidebar: SidebarApi }
        cleanup(
            sidebar.addButton({
                id: 'badgeify',
                icon: 'MedalIcon',
                label: 'Badgeify',
                order: 50,
                onPress: () => sidebar.openSettings(plugin.manifest.id),
            }),
            () => {
                clearTimeout(connecting)
                Dispatcher.unsubscribe('CONNECTION_OPEN', resumeSoon)
                Dispatcher.unsubscribe('LOGOUT', loggedOut)
            },
        )
    },
    stop() {
        instance.controller?.dispose()
        instance.controller = undefined
    },
    SettingsComponent: Screen,
})
