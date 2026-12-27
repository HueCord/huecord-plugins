import { RootNavigationRef } from '@huecord/discord/modules/main_tabs_v2'
import * as SettingsModule from '@huecord/discord/modules/settings'
import { before } from '@huecord/patcher'
import { ReactJSXRuntime } from '@huecord/react'
import { createEntryPatcher } from './buttons'
import { registry } from './instance'
import {
    augmentGuildsBarListProps,
    isGuildsBarListProps,
    resetLayoutBridge,
} from './layout'
import { openManageSheet } from './ManageSheet'
import { openSettingsRoute } from './navigation'
import SettingsComponent from './settings'
import { followShortcuts } from './shortcuts'
import type { Settings } from './ButtonList'
import type { NavigationLike } from './navigation'
import type { SidebarButton } from './registry'
import type { ShortcutSource } from './shortcuts'

export interface SidebarApi {
    addButton(button: SidebarButton): () => void
    openSettings(pluginId: string): void
}

function openSettings(pluginId: string) {
    const navigation = RootNavigationRef.getRootNavigationRef() as
        | NavigationLike
        | undefined
    if (!navigation) throw new Error('A navegação do Discord ainda não abriu')
    openSettingsRoute(navigation, pluginId)
}

function patchGuildsBarList<Args extends [unknown, unknown?, ...unknown[]]>(
    args: Args,
): Args {
    const props = args[1]
    if (!isGuildsBarListProps(props)) return args

    args[1] = augmentGuildsBarListProps(props)
    return args
}

export default plugin<{ jsonStorage: Settings }>({
    jsonStorage: {
        load: true,
        default: { hidden: [] },
    },
    start({ cleanup, decorate, jsonStorage }) {
        const applyHidden = () => registry.hide(jsonStorage.cache?.hidden ?? [])
        applyHidden()
        cleanup(jsonStorage.subscribe(applyHidden))

        decorate(dependent => {
            ;(dependent.api as unknown as { sidebar: SidebarApi }).sidebar = {
                addButton: registry.add,
                openSettings,
            }
        })

        const patchEntry = createEntryPatcher(registry, () =>
            openManageSheet(jsonStorage),
        )

        cleanup(
            before(ReactJSXRuntime, 'jsx', patchEntry),
            before(ReactJSXRuntime, 'jsxs', patchEntry),
            before(ReactJSXRuntime, 'jsx', patchGuildsBarList),
            before(ReactJSXRuntime, 'jsxs', patchGuildsBarList),
            resetLayoutBridge,
            followShortcuts(SettingsModule as ShortcutSource, {
                add: registry.add,
                open: openSettings,
            }),
        )
    },
    stop() {
        registry.clear()
    },
    SettingsComponent,
})

export type { SidebarButton }
