import { Stores } from '@huecord/discord/flux'
import { lookupModule } from '@huecord/modules/finders'
import { withProps } from '@huecord/modules/finders/filters'
import { createController, DefaultSettings } from './controller'
import { createDesktopApi } from './desktop'
import { createQuestApi } from './discord'
import { instance } from './instance'
import { createPremiumClient, PremiumApiUrl } from './premium'
import Screen, { notify, premiumContext } from './ui/Screen'
import type { Settings } from './controller'
import type { NativeHttp } from './discord'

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

const currentUser = () =>
    (Stores.UserStore as unknown as UserStore | undefined)?.getCurrentUser()

export default plugin<{ jsonStorage: Settings }>({
    jsonStorage: {
        load: true,
        default: DefaultSettings,
    },
    start({ jsonStorage, plugin }) {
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

        const controller = createController({
            api: createQuestApi(nativeHttp),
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
        void controller.checkPremium()
        void controller.refresh()
    },
    stop() {
        instance.controller?.dispose()
        instance.controller = undefined
        premiumContext.client = undefined
        premiumContext.currentUser = undefined
    },
    SettingsComponent: Screen,
})
