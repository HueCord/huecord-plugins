import { before } from '@huecord/patcher'
import { ReactJSXRuntime } from '@huecord/react'
import { createEntryPatcher } from './buttons'
import {
    augmentGuildsBarListProps,
    isGuildsBarListProps,
    resetLayoutBridge,
} from './layout'
import { createRegistry } from './registry'
import type { SidebarButton } from './registry'

export interface SidebarApi {
    addButton(button: SidebarButton): () => void
}

const registry = createRegistry()

function patchGuildsBarList<Args extends [unknown, unknown?, ...unknown[]]>(
    args: Args,
): Args {
    const props = args[1]
    if (!isGuildsBarListProps(props)) return args

    args[1] = augmentGuildsBarListProps(props)
    return args
}

export default plugin({
    start({ cleanup, decorate, plugin }) {
        decorate(dependent => {
            ;(dependent.api as unknown as { sidebar: SidebarApi }).sidebar = {
                addButton: registry.add,
            }
        })

        if (plugin.startedLate) {
            plugin.requireReload()
            return
        }

        const patchEntry = createEntryPatcher(registry)

        cleanup(
            before(ReactJSXRuntime, 'jsx', patchEntry),
            before(ReactJSXRuntime, 'jsxs', patchEntry),
            before(ReactJSXRuntime, 'jsx', patchGuildsBarList),
            before(ReactJSXRuntime, 'jsxs', patchGuildsBarList),
            resetLayoutBridge,
        )
    },
    stop({ plugin }) {
        registry.clear()
        plugin.requireReload()
    },
})

export type { SidebarButton }
