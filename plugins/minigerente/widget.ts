import type { Task, Tasks } from './tasks'

export function createWidget(tasks: Pick<Tasks, 'current' | 'subscribe'>) {
    let hidden: Task | null = null
    const listeners = new Set<() => void>()
    const notify = () => {
        for (const listener of listeners) listener()
    }

    return {
        visible() {
            const task = tasks.current()
            return task && task !== hidden ? task : null
        },
        hide() {
            hidden = tasks.current()
            notify()
        },
        show() {
            hidden = null
            notify()
        },
        subscribe(listener: () => void) {
            listeners.add(listener)
            const unsubscribe = tasks.subscribe(listener)
            return () => {
                listeners.delete(listener)
                unsubscribe()
            }
        },
    }
}

export type Widget = ReturnType<typeof createWidget>
