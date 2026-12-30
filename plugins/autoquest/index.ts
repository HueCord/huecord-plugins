import { Dispatcher } from '@huecord/discord/common/flux'
import { getStore, Stores } from '@huecord/discord/flux'
import { lookupModule } from '@huecord/modules/finders'
import { withProps } from '@huecord/modules/finders/filters'
import { useSyncExternalStore } from 'react'
import { createCaptcha } from './captcha'
import { createController, DefaultSettings } from './controller'
import { createDesktopApi } from './desktop'
import { createQuestApi } from './discord'
import { findHcaptcha } from './hcaptcha'
import { instance } from './instance'
import { patchOverlay } from './overlay'
import { createPremiumClient, PremiumApiUrl } from './premium'
import { pendingCount } from './sidebar'
import Screen, { notify, premiumContext } from './ui/Screen'
import type { Settings } from './controller'
import type { NativeHttp } from './discord'

interface SidebarApi {
    addButton(button: {
        id: string
        icon: string
        label: string
        order?: number
        onPress(): void
        useBadge?(): number | null
    }): () => void
    openSettings?(pluginId: string): void
}

interface PluginSettingsApi {
    openPluginSettings(id: string): void
}

type AuthenticationStore = { getToken(): string | null | undefined }
type UserStore = {
    getCurrentUser():
        | { id: string; username: string; globalName?: string }
        | undefined
}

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

let users: UserStore | undefined

const currentUser = () => users?.getCurrentUser()

export default plugin<{ jsonStorage: Settings }>({
    jsonStorage: {
        load: true,
        default: DefaultSettings,
    },
    start(api) {
        const { jsonStorage, plugin, cleanup } = api
        const premiumClient = createPremiumClient(PremiumApiUrl)

        premiumContext.client = premiumClient
        premiumContext.currentUser = () => {
            const user = currentUser()
            return (
                user && {
                    id: user.id,
                    username: user.globalName || user.username,
                }
            )
        }

        const captcha = createCaptcha({
            ready() {
                try {
                    return !!findHcaptcha()
                } catch (error) {
                    plugin.reportError(error)
                    return false
                }
            },
        })
        instance.captcha = captcha
        patchOverlay(cleanup, error => plugin.reportError(error))

        const controller = createController({
            api: createQuestApi(nativeHttp, undefined, captcha),
            desktop: createDesktopApi({
                token: () =>
                    (
                        Stores.AuthenticationStore as unknown as
                            | AuthenticationStore
                            | undefined
                    )?.getToken(),
                fetch: (input, init) => fetch(input, init),
            }),
            settings: () => ({ ...DefaultSettings, ...jsonStorage.cache }),
            saveSettings: change => void jsonStorage.set(change),
            isPremium: premiumClient.isPremium,
            userId: () => currentUser()?.id,
            notify,
            reportError: message => plugin.reportError(message),
        })

        instance.controller = controller
        cleanup(
            getStore<UserStore>('UserStore', store => {
                users = store
            }),
        )
        void controller.checkPremium()
        void controller.refresh()

        const loggedOut = () => {
            captcha.dismiss()
            controller.loggedOut()
        }
        let connecting: ReturnType<typeof setTimeout> | undefined
        const connected = () => {
            clearTimeout(connecting)
            connecting = setTimeout(() => void controller.connected(), 0)
        }
        const appState = (payload: object) => {
            const { state } = payload as { state?: string }
            if (state === 'active') void controller.resumed()
        }
        Dispatcher.subscribe('APP_STATE_UPDATE', appState)
        Dispatcher.subscribe('LOGOUT', loggedOut)
        Dispatcher.subscribe('CONNECTION_OPEN', connected)
        cleanup(() => {
            clearTimeout(connecting)
            Dispatcher.unsubscribe('APP_STATE_UPDATE', appState)
            Dispatcher.unsubscribe('LOGOUT', loggedOut)
            Dispatcher.unsubscribe('CONNECTION_OPEN', connected)
        })

        const { sidebar, pluginSettings } = api as unknown as {
            sidebar?: SidebarApi
            pluginSettings?: PluginSettingsApi
        }
        if (sidebar)
            cleanup(
                sidebar.addButton({
                    id: 'autoquest',
                    icon: 'QuestsIcon',
                    label: 'AutoQuest',
                    order: 10,
                    onPress: () =>
                        sidebar.openSettings
                            ? sidebar.openSettings(plugin.manifest.id)
                            : pluginSettings?.openPluginSettings(
                                  plugin.manifest.id,
                              ),
                    useBadge: () =>
                        useSyncExternalStore(controller.subscribe, () =>
                            pendingCount(controller.getState()),
                        ),
                }),
            )
    },
    stop() {
        instance.controller?.dispose()
        instance.controller = undefined
        instance.captcha?.dismiss()
        instance.captcha = undefined
        premiumContext.client = undefined
        premiumContext.currentUser = undefined
        users = undefined
    },
    SettingsComponent: Screen,
})
