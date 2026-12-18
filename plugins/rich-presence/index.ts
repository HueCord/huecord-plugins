import { Dispatcher } from '@huecord/discord/common/flux'
import { lookupModule } from '@huecord/modules/finders'
import { withProps } from '@huecord/modules/finders/filters'
import { getErrorStack } from '@huecord/utils/error'
import { buildActivity, DefaultSettings, imagesToResolve } from './activity'
import { createAssetResolver } from './assets'
import SettingsComponent from './settings'
import type { Activity, Settings } from './activity'

interface NativeHttp {
    post(options: {
        url: string
        body?: unknown
    }): Promise<{ status: number; body: any }>
}

const SocketId = 'huecord.rich-presence'
const Pid = 7777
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

const send = (activity: Activity | null) =>
    Dispatcher.dispatch({
        type: 'LOCAL_ACTIVITY_UPDATE',
        activity,
        pid: Pid,
        socketId: SocketId,
    })

export default plugin<{ jsonStorage: Settings }>({
    jsonStorage: {
        load: true,
        default: DefaultSettings,
    },
    start({ cleanup, jsonStorage, plugin }) {
        const resolveAssets = createAssetResolver(nativeHttp)
        let startedAt = Date.now()
        let wasEnabled = false
        let version = 0
        let timer: ReturnType<typeof setTimeout> | undefined

        const apply = async () => {
            const current = ++version
            const settings = { ...DefaultSettings, ...jsonStorage.cache }
            if (settings.enabled && !wasEnabled) startedAt = Date.now()
            wasEnabled = settings.enabled

            const urls = imagesToResolve(settings)
            const resolved = urls.length
                ? await resolveAssets(settings.appId.trim(), urls)
                : {}
            if (current !== version) return

            try {
                send(buildActivity(settings, startedAt, resolved))
            } catch (error) {
                plugin.reportError(
                    `Não foi possível mostrar o Rich Presence: ${getErrorStack(error)}`,
                )
            }
        }

        const schedule = () => {
            clearTimeout(timer)
            timer = setTimeout(() => void apply(), ApplyDelayMs)
        }
        const reconnect = () => void apply()

        Dispatcher.subscribe('CONNECTION_OPEN', reconnect)
        void apply()

        cleanup(jsonStorage.subscribe(schedule), () => {
            clearTimeout(timer)
            Dispatcher.unsubscribe('CONNECTION_OPEN', reconnect)
            version++
            send(null)
        })
    },
    SettingsComponent,
})
