import { callNativeMethodSync } from '@huecord/modules/native'

const dimmed = new Set<string>()

export function setDimmed(ids: Iterable<string>, dim: boolean) {
    const changed = [...ids].filter(id => dimmed.has(id) !== dim)
    if (!changed.length) return

    for (const id of changed) dim ? dimmed.add(id) : dimmed.delete(id)
    callNativeMethodSync('palmdevs.message-logger.setDimmed', [
        JSON.stringify(changed),
        dim,
    ])
}

export function clearDimmed() {
    dimmed.clear()
    callNativeMethodSync('palmdevs.message-logger.clear', [])
}

declare module '@huecord/modules/native' {
    interface NativeMethods {
        'palmdevs.message-logger.setDimmed': [
            [json: string, dim: boolean],
            null,
        ]
        'palmdevs.message-logger.clear': [[], null]
    }
}
