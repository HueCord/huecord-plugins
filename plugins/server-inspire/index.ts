import { ToastActionCreators } from '@huecord/discord/actions'
import { getStore } from '@huecord/discord/flux'
import { lookupModule } from '@huecord/modules/finders'
import { withProps } from '@huecord/modules/finders/filters'
import { parseGuilds } from './guilds'
import { fetchDataUri } from './image'
import { instance } from './instance'
import { sendRequest } from './rest'
import { createSession } from './session'
import Screen from './ui/Screen'
import type { NativeHttp } from './rest'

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

interface UserStore {
    getCurrentUser(): { id: string } | undefined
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

export default plugin({
    start(api) {
        const { cleanup, plugin } = api
        const { sidebar } = api as unknown as { sidebar: SidebarApi }
        let users: UserStore | undefined

        const userId = () => users?.getCurrentUser()?.id
        const session = createSession(
            {
                request: (method, path, body) =>
                    sendRequest(nativeHttp(), method, path, body),
                fetchImage: fetchDataUri,
                sleep: ms => new Promise(resolve => setTimeout(resolve, ms)),
                random: Math.random,
                now: Date.now,
            },
            userId,
        )

        let running = false
        const announce = () => {
            const { status } = session.get()
            if (running && status !== 'running')
                ToastActionCreators.open('SERVER_INSPIRE_RESULT', {
                    text:
                        status === 'done'
                            ? 'Servidor Inspirado: tudo pronto'
                            : 'Servidor Inspirado: não terminou, abra para ver o motivo',
                })
            running = status === 'running'
        }

        instance.session = session
        instance.userId = userId
        instance.fetchGuilds = async () => {
            const { status, body } = await sendRequest(
                nativeHttp(),
                'get',
                '/users/@me/guilds',
            )
            return status === 200 ? parseGuilds(body) : null
        }

        cleanup(
            getStore<UserStore>('UserStore', store => {
                users = store
            }),
            session.subscribe(announce),
            sidebar.addButton({
                id: 'server-inspire',
                icon: 'MagicWandIcon',
                label: 'Servidor Inspirado',
                order: 60,
                onPress: () => sidebar.openSettings(plugin.manifest.id),
            }),
        )
    },
    stop() {
        instance.session?.close()
        instance.session = undefined
        instance.userId = undefined
        instance.fetchGuilds = undefined
    },
    SettingsComponent: Screen,
})
