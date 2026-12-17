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
    let seq = 0
    let snapshot: SidebarButton[] = []

    const changed = () => {
        snapshot = [...buttons.values()]
            .sort(
                (a, b) =>
                    (a.button.order ?? 100) - (b.button.order ?? 100) ||
                    a.seq - b.seq,
            )
            .map(entry => entry.button)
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
