import type { SavedHistory } from './history'

export interface HistoryFile {
    get(): Promise<SavedHistory>
    set(value: SavedHistory, replace: true): Promise<void>
}

interface Options {
    file: HistoryFile
    enabled(): boolean
    save(): SavedHistory
    restore(saved: SavedHistory): void
    delayMs?: number
}

const SaveDelayMs = 2_000
const Empty: SavedHistory = { version: 1, logs: {} }

export function createSaver({
    file,
    enabled,
    save,
    restore,
    delayMs = SaveDelayMs,
}: Options) {
    let timer: ReturnType<typeof setTimeout> | undefined
    let dirty = false
    let loaded = false
    let disposed = false

    async function flush() {
        clearTimeout(timer)
        timer = undefined
        if (!dirty || !loaded) return
        dirty = false
        await file.set(enabled() ? save() : Empty, true)
    }

    function schedule() {
        if (disposed) return
        dirty = true
        timer ??= setTimeout(() => void flush(), delayMs)
    }

    return {
        schedule,
        flush,
        async load() {
            try {
                const saved = await file.get()
                if (!disposed && enabled()) restore(saved)
            } finally {
                loaded = true
                if (dirty) schedule()
            }
        },
        dispose() {
            disposed = true
            clearTimeout(timer)
            timer = undefined
        },
    }
}
