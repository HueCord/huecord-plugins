import { getAssetIdByName } from '@huecord/assets'
import { ActionSheetActionCreators } from '@huecord/discord/actions'
import { Design } from '@huecord/discord/design'
import { getStore } from '@huecord/discord/flux'
import { lookupModule } from '@huecord/modules/finders'
import { withProps } from '@huecord/modules/finders/filters'
import { DefaultSettings, emptyDraft } from './entries'
import { instance, setDraft } from './instance'
import { placeFrom } from './places'
import { createScheduler } from './scheduler'
import { createSender } from './sender'
import SettingsComponent from './ui/Screen'
import type { Settings } from './entries'
import type { ChannelLike } from './places'
import type { Reply } from './sender'

const CheckEveryMs = 15_000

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

interface ActionSheetPatcher {
    registerActionSheetPatch<P>(
        finder: string | RegExp,
        callback: (tree: React.ReactElement[], props: P) => void,
    ): () => void
}

type NativeHttp = Record<
    'get' | 'post',
    (request: { url: string; body?: unknown }) => Promise<Reply>
>

interface Stores {
    users?: { getCurrentUser(): { id: string } | undefined }
    connection?: { isConnected(): boolean }
    authentication?: { getSessionId(): string | null | undefined }
    channels?: { getChannel(id: string): ChannelLike | undefined }
    guilds?: { getGuild(id: string): { name?: string } | undefined }
    selected?: { getLastSelectedChannelId(): string | null | undefined }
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

async function request(
    method: 'get' | 'post',
    url: string,
    body?: unknown,
): Promise<Reply> {
    const client = nativeHttp()
    try {
        const reply = await client[method](
            body === undefined ? { url } : { url, body },
        )
        return {
            status: reply.status,
            body: reply.body,
            headers: reply.headers,
        }
    } catch (error: any) {
        return {
            status: Number(error?.status) || 0,
            body: error?.body,
            headers: error?.headers,
        }
    }
}

export default plugin<{ jsonStorage: Settings }>({
    jsonStorage: {
        load: true,
        default: DefaultSettings,
    },
    start(api) {
        const { cleanup, jsonStorage, plugin, unscoped } = api
        const { sidebar } = api as unknown as { sidebar: SidebarApi }
        const stores: Stores = {}
        const open = () => sidebar.openSettings(plugin.manifest.id)

        const userId = () => stores.users?.getCurrentUser()?.id
        const placeOf = (channelId: string) => {
            const channel = stores.channels?.getChannel(channelId)
            return placeFrom(
                channel,
                channel?.guild_id
                    ? stores.guilds?.getGuild(channel.guild_id)?.name
                    : undefined,
            )
        }
        const sender = createSender({
            request,
            sessionId: () => stores.authentication?.getSessionId(),
            now: Date.now,
        })
        const scheduler = createScheduler({
            entries: () => jsonStorage.cache?.entries ?? [],
            save: entries => void jsonStorage.set({ entries }, true),
            send: sender.send,
            userId,
            isConnected: () => stores.connection?.isConnected() ?? false,
            now: Date.now,
        })
        const timer = setInterval(
            () =>
                void scheduler.tick().catch(error => plugin.reportError(error)),
            CheckEveryMs,
        )

        instance.scheduler = scheduler
        instance.userId = userId
        instance.placeOf = placeOf
        instance.openChannelId = () =>
            stores.selected?.getLastSelectedChannelId()

        const keep =
            <Key extends keyof Stores>(key: Key) =>
            (store: Stores[Key]) => {
                stores[key] = store
            }

        cleanup(
            () => clearInterval(timer),
            getStore('UserStore', keep('users')),
            getStore('GatewayConnectionStore', keep('connection')),
            getStore('AuthenticationStore', keep('authentication')),
            getStore('ChannelStore', keep('channels')),
            getStore('GuildStore', keep('guilds')),
            getStore('SelectedChannelStore', keep('selected')),
            sidebar.addButton({
                id: 'auto-message',
                icon: 'TimerIcon',
                label: 'Mensagem automática',
                order: 45,
                onPress: open,
            }),
        )

        const patcher = (
            unscoped as { ActionSheetPatcher?: ActionSheetPatcher }
        ).ActionSheetPatcher
        if (!patcher) return

        cleanup(
            patcher.registerActionSheetPatch<{ channelId: string }>(
                /^ChannelLongPress/,
                (tree, { channelId }) => {
                    const place = placeOf(channelId)
                    if (!place) return

                    tree.push(
                        <Design.ActionSheetRow.Group hasIcons>
                            <Design.ActionSheetRow
                                label="Mensagem automática aqui"
                                icon={
                                    <Design.ActionSheetRow.Icon
                                        source={getAssetIdByName('TimerIcon')!}
                                    />
                                }
                                onPress={() => {
                                    ActionSheetActionCreators.hideActionSheet()
                                    setDraft(emptyDraft(place))
                                    open()
                                }}
                            />
                        </Design.ActionSheetRow.Group>,
                    )
                },
            ),
        )
    },
    stop() {
        instance.scheduler?.close()
        instance.scheduler = undefined
        instance.userId = undefined
        instance.placeOf = undefined
        instance.openChannelId = undefined
        setDraft(undefined)
    },
    SettingsComponent,
})
