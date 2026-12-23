import { buildActivity } from './activity'
import type { Activity, Settings } from './activity'
import type { ResolvedImage } from './assets'

export interface PresenceImages {
    large: ResolvedImage
    small: ResolvedImage
}

export interface PresenceDeps {
    settings(): Settings
    resolve(value: unknown): Promise<ResolvedImage>
    send(activity: Activity | null): void
    now(): number
    later(run: () => void, ms: number): () => void
}

export const RetryDelays = [5_000, 20_000, 60_000, 300_000]

const NoImages: PresenceImages = { large: {}, small: {} }

export function createPresence({
    settings: read,
    resolve,
    send,
    now,
    later,
}: PresenceDeps) {
    const listeners = new Set<() => void>()
    let images = NoImages
    let startedAt = now()
    let wasEnabled = false
    let version = 0
    let attempts = 0
    let cancel: (() => void) | undefined

    function publish(next: PresenceImages) {
        images = next
        for (const listener of listeners) listener()
    }

    function planNext({ large, small }: PresenceImages) {
        const failed = [large, small].some(
            ({ problem }) => problem === 'failed',
        )
        if (failed) {
            const delay = RetryDelays[attempts++]
            if (delay !== undefined) cancel = later(() => void run(), delay)
            return
        }
        attempts = 0
        const expiries = [large, small].flatMap(({ expiresAt }) =>
            expiresAt === undefined ? [] : [expiresAt],
        )
        if (expiries.length)
            cancel = later(
                () => void run(),
                Math.max(Math.min(...expiries) - now(), RetryDelays[0]!),
            )
    }

    async function run() {
        const current = ++version
        cancel?.()
        cancel = undefined

        const settings = read()
        if (settings.enabled && !wasEnabled) startedAt = now()
        wasEnabled = settings.enabled
        if (!settings.enabled) {
            send(null)
            if (!listeners.size) {
                publish(NoImages)
                return
            }
        }

        const [large, small] = await Promise.all([
            resolve(settings.largeImage),
            resolve(settings.smallImage),
        ])
        if (current !== version) return

        publish({ large, small })
        planNext(images)
        if (settings.enabled)
            send(
                buildActivity(settings, startedAt, {
                    large: large.key,
                    small: small.key,
                }),
            )
    }

    return {
        images: () => images,
        subscribe(listener: () => void) {
            listeners.add(listener)
            if (!read().enabled) void run()
            return () => void listeners.delete(listener)
        },
        apply() {
            attempts = 0
            return run()
        },
        stop() {
            version++
            cancel?.()
            cancel = undefined
            publish(NoImages)
            send(null)
        },
    }
}

export type Presence = ReturnType<typeof createPresence>
