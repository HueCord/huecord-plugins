import type { SidebarButton } from './registry'

export interface SettingsShortcut {
    id: string
    icon: string
    label: string
    route: string
    order?: number
}

export interface ShortcutSource {
    getSettingsShortcuts?(): readonly SettingsShortcut[]
    subscribeSettingsShortcuts?(listener: () => void): () => void
}

interface Options {
    add(button: SidebarButton): () => void
    open(route: string): void
}

export function followShortcuts(
    { getSettingsShortcuts, subscribeSettingsShortcuts }: ShortcutSource,
    { add, open }: Options,
): () => void {
    if (!getSettingsShortcuts || !subscribeSettingsShortcuts) return () => {}

    const shown = new Map<SettingsShortcut, () => void>()

    const update = () => {
        const current = getSettingsShortcuts()
        for (const [shortcut, remove] of shown) {
            if (current.includes(shortcut)) continue
            shown.delete(shortcut)
            remove()
        }
        for (const shortcut of current) {
            if (shown.has(shortcut)) continue
            const { route, ...button } = shortcut
            shown.set(shortcut, add({ ...button, onPress: () => open(route) }))
        }
    }

    const unsubscribe = subscribeSettingsShortcuts(update)
    update()

    return () => {
        unsubscribe()
        for (const remove of shown.values()) remove()
        shown.clear()
    }
}
