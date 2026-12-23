import { Design } from '@huecord/discord/design'
import { Stores } from '@huecord/discord/flux'
import {
    getModuleWithImportedPath,
    lookupModuleWithImportedPath,
} from '@huecord/discord/utils/modules/finders'
import { instead } from '@huecord/patcher'
import { afterJSX } from '@huecord/react/jsx-runtime'
import { cloneElement, isValidElement } from 'react'
import { View } from 'react-native'
import { guildPlace } from './menu'
import { openActionsSheet } from './ui/ActionsSheet'
import HeaderButton from './ui/HeaderButton'
import ProgressWidget from './ui/ProgressWidget'
import type { ComponentType, ReactElement, ReactNode } from 'react'

type Cleanup = (...undos: (() => unknown)[]) => void
type Report = (error: unknown) => void

interface HeaderActionsModule {
    default?: ComponentType<{ channelId?: string | null }>
}

interface ToastContainerModule {
    ToastContainer?: ComponentType<{
        overlay?: boolean
        offset?: { top?: number }
    }>
}

interface GuildActionsModule {
    GuildActionSheetSecondaryActions?: (props: {
        guild?: { id?: string; name?: string }
    }) => ReactNode
}

interface SafeAreaEntry {
    safeAreaInsets?: { top?: number }
}

interface SafeAreaStore {
    getState?(): { byAppEntry?: Record<string, SafeAreaEntry> }
    setState?(state: { byAppEntry: Record<string, SafeAreaEntry> }): void
}

const Paths = {
    header: 'modules/main_tabs_v2/native/channel/ChannelActions.tsx',
    toasts: 'design/mana/components/Toast/ToastContainer.native.tsx',
    guildSheet:
        'modules/guild_action_sheet/native/components/GuildActionSheetActions.tsx',
    safeArea: 'modules/safe_area/SafeAreaStore.native.tsx',
}

const InsetNudge = 0.0001
const headerRow = { flexDirection: 'row', alignItems: 'center' } as const

function redrawOverlay() {
    const [module] = lookupModuleWithImportedPath<{ default?: SafeAreaStore }>(
        Paths.safeArea,
    )
    const store = module?.default
    const entries = store?.getState?.()?.byAppEntry
    if (!entries || !store?.setState) return
    store.setState({
        byAppEntry: Object.fromEntries(
            Object.entries(entries).map(([key, entry]) => {
                const insets = entry?.safeAreaInsets
                return [
                    key,
                    typeof insets?.top === 'number'
                        ? {
                              ...entry,
                              safeAreaInsets: {
                                  ...insets,
                                  top: insets.top + InsetNudge,
                              },
                          }
                        : entry,
                ]
            }),
        ),
    })
}

export function patchHeader(cleanup: Cleanup, report: Report) {
    cleanup(
        getModuleWithImportedPath<HeaderActionsModule>(
            Paths.header,
            ({ default: HeaderActions }) => {
                if (!HeaderActions)
                    return report('O topo do chat do Discord mudou')
                cleanup(
                    afterJSX(HeaderActions, element => {
                        const channelId = element?.props?.channelId
                        if (!channelId) return element
                        return (
                            <View key={element.key} style={headerRow}>
                                <HeaderButton channelId={channelId} />
                                {element}
                            </View>
                        )
                    }),
                )
            },
        ),
    )
}

export function patchOverlay(cleanup: Cleanup, report: Report) {
    cleanup(
        getModuleWithImportedPath<ToastContainerModule>(
            Paths.toasts,
            ({ ToastContainer }) => {
                if (!ToastContainer)
                    return report('A camada de avisos do Discord mudou')
                const redraw = setTimeout(() => {
                    try {
                        redrawOverlay()
                    } catch (error) {
                        report(error)
                    }
                }, 0)
                cleanup(
                    () => clearTimeout(redraw),
                    afterJSX(ToastContainer, element => {
                        const { overlay, offset } = element?.props ?? {}
                        if (overlay !== true) return element
                        return (
                            <>
                                {element}
                                <ProgressWidget top={offset?.top} />
                            </>
                        )
                    }),
                )
            },
        ),
    )
}

function withCleanRow(result: ReactNode, guildId: string): ReactNode {
    const row = (
        <Design.ActionSheetRow
            key="huecord-minigerente"
            label="Limpar minhas mensagens"
            onPress={() =>
                openActionsSheet(
                    guildPlace(
                        guildId,
                        (
                            Stores.GuildStore as unknown as
                                | { getGuild(id: string): { name?: string } }
                                | undefined
                        )?.getGuild(guildId)?.name,
                    ),
                )
            }
        />
    )
    if (!isValidElement(result))
        return <Design.ActionSheetRow.Group>{row}</Design.ActionSheetRow.Group>

    const group = result as ReactElement<{ children?: ReactNode }>
    const { children } = group.props
    const list = Array.isArray(children)
        ? children
        : children == null
          ? []
          : [children]
    return cloneElement(group, undefined, ...list, row)
}

export function patchGuildSheet(cleanup: Cleanup, report: Report) {
    cleanup(
        getModuleWithImportedPath<GuildActionsModule>(
            Paths.guildSheet,
            module => {
                if (
                    typeof module.GuildActionSheetSecondaryActions !==
                    'function'
                )
                    return report('O menu do servidor do Discord mudou')
                cleanup(
                    instead(
                        module as Required<GuildActionsModule>,
                        'GuildActionSheetSecondaryActions',
                        (args, original) => {
                            const result = Reflect.apply(
                                original,
                                undefined,
                                args,
                            )
                            const guildId = args[0]?.guild?.id
                            if (!guildId) return result
                            try {
                                return withCleanRow(result, guildId)
                            } catch (error) {
                                report(error)
                                return result
                            }
                        },
                    ),
                )
            },
        ),
    )
}
