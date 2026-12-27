import { callNativeMethodSync } from '@huecord/modules/native'

const dimmed = new Set<string>()

let styled = false

export function canStyleText() {
    if (styled) return true
    try {
        styled = callNativeMethodSync('palmdevs.message-logger.ready', [])
    } catch {
        styled = false
    }
    return styled
}

export function setDimmed(ids: Iterable<string>, dim: boolean) {
    const changed = [...ids].filter(id => dimmed.has(id) !== dim)
    if (!changed.length) return

    for (const id of changed) dim ? dimmed.add(id) : dimmed.delete(id)
    try {
        callNativeMethodSync('palmdevs.message-logger.setDimmed', [
            JSON.stringify(changed),
            dim,
        ])
    } catch {
        return
    }
}

export function clearDimmed() {
    dimmed.clear()
    try {
        callNativeMethodSync('palmdevs.message-logger.clear', [])
    } catch {
        return
    }
}

declare module '@huecord/modules/native' {
    interface NativeMethods {
        'palmdevs.message-logger.ready': [[], boolean]
        'palmdevs.message-logger.setDimmed': [
            [json: string, dim: boolean],
            null,
        ]
        'palmdevs.message-logger.clear': [[], null]
    }
}
