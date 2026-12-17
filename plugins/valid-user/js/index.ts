import { ToastActionCreators } from '@huecord/discord/actions'
import { Dispatcher } from '@huecord/discord/common/flux'
import { ImportTrackerModuleId } from '@huecord/discord/common/import-tracker'
import { LoggerModuleId } from '@huecord/discord/common/logger'
import { Stores, withStoreName } from '@huecord/discord/flux'
import { Clipboard } from '@huecord/externals/react-native-clipboard'
import { getModules, lookupModule } from '@huecord/modules/finders'
import {
    withDependencies,
    withName,
    withProps,
} from '@huecord/modules/finders/filters'
import { instead } from '@huecord/patcher'
import type { DiscordModules } from '@huecord/discord/types'

const NoAccessTitleKey = 'r0DLNm'
const NoAccessBodyKey = 'Fqqbhg'
const SNOWFLAKE = /^\d{17,20}$/

interface Intl {
    intl: { formatToPlainString(message: unknown): string }
    t: Record<string, unknown>
    getAvailableLocales(): unknown
}

type ProfileSheet = (props: { userId: string }) => void

type Alerts = Record<'close' | 'openLazy' | 'confirm', unknown> & {
    show(props: unknown): unknown
}

type Http = {
    HTTP: { get(options: { url: string }): Promise<{ body?: unknown }> }
}

interface Message {
    id: string
    content?: string
}

async function cacheUser(userId: string) {
    http ??= lookupModule(withProps('HTTP', 'post'))[0] as Http | undefined
    if (!http) throw new Error('Módulo HTTP não encontrado')

    const { body } = await http.HTTP.get({ url: `/users/${userId}` })
    Dispatcher.dispatch({ type: 'USER_UPDATE', user: body })
}

const RedrawDelay = 0
const redraws = new Set<ReturnType<typeof setTimeout>>()

function redrawMentions(userId: string) {
    const SelectedChannelStore =
        Stores.SelectedChannelStore as DiscordModules.Flux.Store<{
            getChannelId(): string | undefined
        }>
    const channelId = SelectedChannelStore.getChannelId()
    if (!channelId) return

    const MessageStore = Stores.MessageStore as DiscordModules.Flux.Store<{
        getMessages(channelId: string): { toArray(): Message[] }
    }>
    const mention = new RegExp(`<@!?${userId}>`)

    for (const { id, content } of MessageStore.getMessages(
        channelId,
    ).toArray()) {
        if (!content || !mention.test(content)) continue

        Dispatcher.dispatch({
            type: 'MESSAGE_UPDATE',
            message: { id, channel_id: channelId, content: `${content}\u200b` },
        })
        const timer = setTimeout(() => {
            redraws.delete(timer)
            Dispatcher.dispatch({
                type: 'MESSAGE_UPDATE',
                message: { id, channel_id: channelId, content },
            })
        }, RedrawDelay)
        redraws.add(timer)
    }
}

let intl: Intl | undefined
let profileSheet: ProfileSheet | undefined
let http: Http | undefined

function findProfileSheet() {
    const named = withName<ProfileSheet>('showUserProfileActionSheet')
    const { ordered, relative } = withDependencies
    const [, UserStoreId] = lookupModule(withStoreName('UserStore'))

    const [exact] = lookupModule(
        named.and(
            withDependencies(
                ordered([
                    LoggerModuleId,
                    UserStoreId,
                    relative(1),
                    relative(2),
                    relative(3),
                    ImportTrackerModuleId,
                ]),
            ),
        ),
    )

    return exact ?? lookupModule(named)[0]
}

function isNoAccessAlert(
    props: unknown,
    { intl, t }: Intl,
): props is { onConfirmSecondary(): void } {
    return (
        typeof props === 'object' &&
        props !== null &&
        'title' in props &&
        props.title === intl.formatToPlainString(t[NoAccessTitleKey]) &&
        'body' in props &&
        props.body === intl.formatToPlainString(t[NoAccessBodyKey]) &&
        'onConfirmSecondary' in props &&
        typeof props.onConfirmSecondary === 'function'
    )
}

function readUserId(copyUserId: () => void) {
    let copied: string | undefined
    const restore = [
        instead(Clipboard, 'setString', ([text]: [string]) => {
            copied = text
        }),
        instead(ToastActionCreators, 'open', () => {}),
    ]

    try {
        copyUserId()
    } finally {
        for (const undo of restore) undo()
    }

    return copied && SNOWFLAKE.test(copied) ? copied : undefined
}

export default plugin({
    start({ cleanup, plugin }) {
        cleanup(() => {
            for (const timer of redraws) clearTimeout(timer)
            redraws.clear()
        })
        cleanup(
            getModules(
                withProps<Alerts>('show', 'close', 'openLazy', 'confirm'),
                alerts => {
                    cleanup(
                        instead(alerts, 'show', ([props], orig) => {
                            try {
                                intl ??= lookupModule(
                                    withProps<Intl>(
                                        'intl',
                                        't',
                                        'getAvailableLocales',
                                    ),
                                )[0]
                                if (!intl)
                                    throw new Error(
                                        'Módulo Intl não encontrado',
                                    )

                                if (isNoAccessAlert(props, intl)) {
                                    const userId = readUserId(
                                        props.onConfirmSecondary,
                                    )
                                    profileSheet ??= findProfileSheet()
                                    if (userId && profileSheet) {
                                        profileSheet({ userId })
                                        cacheUser(userId)
                                            .then(() => redrawMentions(userId))
                                            .catch(plugin.reportError)
                                        return
                                    }

                                    plugin.reportError(
                                        new Error(
                                            userId
                                                ? 'Painel de perfil não encontrado'
                                                : 'Não foi possível ler o ID do usuário no alerta',
                                        ),
                                    )
                                }
                            } catch (error) {
                                plugin.reportError(error)
                            }

                            return orig.call(alerts, props)
                        }),
                    )
                },
            ),
        )
    },
})
