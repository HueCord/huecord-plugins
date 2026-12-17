import type { Actions, CleanTarget } from './actions'
import type { Tasks } from './tasks'

const listeners = new Set<() => void>()

export const instance: {
    tasks?: Tasks
    actions?: Actions
    target?: CleanTarget
} = {}

export function setTarget(target: CleanTarget | undefined) {
    instance.target = target
    for (const listener of listeners) listener()
}

export function subscribeTarget(listener: () => void) {
    listeners.add(listener)
    return () => {
        listeners.delete(listener)
    }
}
