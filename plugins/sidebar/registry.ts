export interface SidebarButton {
    id: string
    icon: string
    label: string
    order?: number
    onPress(): void
    useBadge?(): number | null
}

export function createRegistry() {
    const buttons = new Map<string, { button: SidebarButton; seq: number }>()
    const listeners = new Set<() => void>()
    let hidden = new Set<string>()
    let seq = 0
    let everything: SidebarButton[] = []
    let snapshot: SidebarButton[] = []

    const changed = () => {
        everything = [...buttons.values()]
            .sort(
                (a, b) =>
                    (a.button.order ?? 100) - (b.button.order ?? 100) ||
                    a.seq - b.seq,
            )
            .map(entry => entry.button)
        snapshot = everything.filter(button => !hidden.has(button.id))
        for (const listener of listeners) listener()
    }

    return {
        add(button: SidebarButton) {
            const entry = { button, seq: seq++ }
            buttons.set(button.id, entry)
            changed()
            return () => {
                if (buttons.get(button.id) !== entry) return
                buttons.delete(button.id)
                changed()
            }
        },
        list: () => snapshot,
        all: () => everything,
        hide(ids: readonly string[]) {
            hidden = new Set(ids)
            changed()
        },
        subscribe(listener: () => void) {
            listeners.add(listener)
            return () => {
                listeners.delete(listener)
            }
        },
        clear() {
            buttons.clear()
            changed()
        },
    }
}

export type Registry = ReturnType<typeof createRegistry>
