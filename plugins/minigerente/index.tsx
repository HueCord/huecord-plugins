import { getAssetIdByName } from '@huecord/assets'
import {
    ActionSheetActionCreators,
    ToastActionCreators,
} from '@huecord/discord/actions'
import { Design } from '@huecord/discord/design'
import { Stores } from '@huecord/discord/flux'
import { lookupModule } from '@huecord/modules/finders'
import { withProps } from '@huecord/modules/finders/filters'
import { createActions } from './actions'
import { confirm } from './confirm'
import { instance, setTarget } from './instance'
import { createRestApi } from './rest'
import { createTasks } from './tasks'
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
    openSettings?(pluginId: string): void
}

interface ActionSheetPatcher {
    registerActionSheetPatch<P>(
        finder: string | RegExp,
        callback: (tree: React.ReactElement[], props: P) => void,
    ): () => void
}

interface ChannelLike {
    id: string
    guild_id?: string | null
    name?: string
    type: number
}

type UserStore = { getCurrentUser(): { id: string } | undefined }
type ChannelStore = { getChannel(id: string): ChannelLike | undefined }

const TextChannelTypes = new Set([0, 1, 2, 3, 5, 10, 11, 12, 13, 15, 16])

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
        const { cleanup, plugin, unscoped } = api
        const { sidebar, pluginSettings } = api as unknown as {
            sidebar?: SidebarApi
            pluginSettings?: { openPluginSettings(id: string): void }
        }
        const rest = createRestApi(nativeHttp)
        const tasks = createTasks()
        const open = () => {
            try {
                if (sidebar?.openSettings)
                    sidebar.openSettings(plugin.manifest.id)
                else pluginSettings?.openPluginSettings(plugin.manifest.id)
            } catch (error) {
                plugin.reportError(error)
            }
        }

        instance.tasks = tasks
        instance.actions = createActions({
            api: () => rest,
            env: {
                sleep: ms => new Promise(resolve => setTimeout(resolve, ms)),
                random: Math.random,
            },
            userId: () =>
                (
                    Stores.UserStore as unknown as UserStore | undefined
                )?.getCurrentUser()?.id,
            confirm,
            notify: (text, variant) =>
                ToastActionCreators.open('MINIGERENTE_RESULT', {
                    text,
                    variant,
                }),
            tasks,
        })

        if (sidebar)
            cleanup(
                sidebar.addButton({
                    id: 'minigerente',
                    icon: 'TrashIcon',
                    label: 'MiniGerente',
                    order: 20,
                    onPress: open,
                }),
            )

        const patcher = (
            unscoped as { ActionSheetPatcher?: ActionSheetPatcher }
        ).ActionSheetPatcher
        if (patcher)
            cleanup(
                patcher.registerActionSheetPatch<{ channelId: string }>(
                    /^ChannelLongPress/,
                    (tree, props) => {
                        const channel = (
                            Stores.ChannelStore as unknown as
                                | ChannelStore
                                | undefined
                        )?.getChannel(props.channelId)
                        if (!channel || !TextChannelTypes.has(channel.type))
                            return

                        tree.push(
                            <Design.ActionSheetRow.Group hasIcons>
                                <Design.ActionSheetRow
                                    label="Limpar minhas mensagens"
                                    variant="danger"
                                    icon={
                                        <Design.ActionSheetRow.Icon
                                            source={
                                                getAssetIdByName('TrashIcon')!
                                            }
                                        />
                                    }
                                    onPress={() => {
                                        ActionSheetActionCreators.hideActionSheet()
                                        setTarget({
                                            channelId: channel.id,
                                            guildId: channel.guild_id ?? null,
                                            name: channel.name,
                                        })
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
        instance.tasks?.close()
        instance.tasks = undefined
        instance.actions = undefined
        setTarget(undefined)
    },
    SettingsComponent: Screen,
})
