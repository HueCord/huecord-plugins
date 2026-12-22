import { Dispatcher } from '@huecord/discord/common/flux'
import { lookupModule } from '@huecord/modules/finders'
import { withProps } from '@huecord/modules/finders/filters'
import { getErrorStack } from '@huecord/utils/error'
import { DefaultSettings } from './activity'
import { createImageResolver } from './assets'
import { createPresence } from './presence'
import SettingsComponent, { setPresence } from './settings'
import type { Settings } from './activity'
import type { NativeHttp } from './assets'

const SocketId = 'huecord.rich-presence'
const ApplyDelayMs = 800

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
    start({ cleanup, jsonStorage, plugin }) {
        let timer: ReturnType<typeof setTimeout> | undefined

        const presence = createPresence({
            settings: () => ({ ...DefaultSettings, ...jsonStorage.cache }),
            resolve: createImageResolver(nativeHttp),
            send: activity =>
                void Dispatcher.dispatch({
                    type: 'LOCAL_ACTIVITY_UPDATE',
                    activity,
                    socketId: SocketId,
                }),
            now: Date.now,
            later: (run, ms) => {
                const id = setTimeout(run, ms)
                return () => clearTimeout(id)
            },
        })

        const apply = () => {
            presence
                .apply()
                .catch(error =>
                    plugin.reportError(
                        `Não foi possível mostrar o Rich Presence: ${getErrorStack(error)}`,
                    ),
                )
        }
        const schedule = () => {
            clearTimeout(timer)
            timer = setTimeout(apply, ApplyDelayMs)
        }

        setPresence(presence)
        Dispatcher.subscribe('CONNECTION_OPEN', apply)
        apply()

        cleanup(jsonStorage.subscribe(schedule), () => {
            clearTimeout(timer)
            Dispatcher.unsubscribe('CONNECTION_OPEN', apply)
            setPresence(undefined)
            presence.stop()
        })
    },
    SettingsComponent,
})
