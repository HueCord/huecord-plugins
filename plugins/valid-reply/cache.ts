export interface RecordCache<T> {
    get(key: string): T | undefined
    set(key: string, value: T): void
    delete(key: string): boolean
    clear(): void
    size(): number
}

export function createRecordCache<T>(
    max: number,
    onEvict?: (key: string) => void,
): RecordCache<T> {
    const entries = new Map<string, T>()

    return {
        get(key) {
            const value = entries.get(key)
            if (value === undefined) return undefined
            entries.delete(key)
            entries.set(key, value)
            return value
        },
        set(key, value) {
            entries.delete(key)
            entries.set(key, value)
            while (entries.size > max) {
                const oldest = entries.keys().next().value
                if (oldest === undefined) break
                entries.delete(oldest)
                onEvict?.(oldest)
            }
        },
        delete: key => entries.delete(key),
        clear: () => entries.clear(),
        size: () => entries.size,
    }
}

export interface ChannelVersions {
    bump(channelId: string): void
    wrap<V>(channelId: string, value: V): V
    clear(): void
}

interface Wrapped {
    source: unknown
    version: number
    value: unknown
}

function copy<V>(value: V): V {
    if (value instanceof Set) return new Set(value) as V
    if (Array.isArray(value)) return [...value] as V
    return value
}

export function createChannelVersions(): ChannelVersions {
    const versions = new Map<string, number>()
    const wrapped = new Map<string, Wrapped>()

    return {
        bump(channelId) {
            versions.set(channelId, (versions.get(channelId) ?? 0) + 1)
        },
        wrap(channelId, value) {
            const version = versions.get(channelId)
            if (version === undefined) return value

            const cached = wrapped.get(channelId)
            if (cached && cached.source === value && cached.version === version)
                return cached.value as typeof value

            const fresh = copy(value)
            wrapped.set(channelId, { source: value, version, value: fresh })
            return fresh
        },
        clear() {
            versions.clear()
            wrapped.clear()
        },
    }
}
