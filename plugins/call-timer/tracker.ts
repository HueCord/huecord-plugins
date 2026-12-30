import { getStore } from '@huecord/discord/flux'
import { createCallClock, formatElapsed } from './clock'

interface RTCConnectionStore {
    getChannelId(): string | null | undefined
    getDuration(): number | null | undefined
    addChangeListener(listener: () => void): void
    removeChangeListener(listener: () => void): void
}

const TickMs = 1000

const clock = createCallClock()
const listeners = new Set<() => void>()
let ticker: ReturnType<typeof setInterval> | undefined
let watched: Partial<RTCConnectionStore> | undefined
let stopWaiting: (() => void) | undefined

export function sample() {
    const duration = Number(watched?.getDuration?.() ?? 0)
    clock.observe({
        channelId: watched?.getChannelId?.() ?? null,
        durationMs: Number.isFinite(duration) ? duration : 0,
        now: Date.now(),
    })
}

const tick = () => {
    sample()
    for (const listener of listeners) listener()
}

export function subscribe(listener: () => void) {
    listeners.add(listener)
    sample()
    ticker ??= setInterval(tick, TickMs)

    return () => {
        listeners.delete(listener)
        if (listeners.size || ticker === undefined) return
        clearInterval(ticker)
        ticker = undefined
    }
}

export function elapsedText(): string | null {
    const start = clock.startedAt()
    return start === null ? null : formatElapsed(Date.now() - start)
}

export function watch() {
    stopWaiting = getStore<Partial<RTCConnectionStore>>(
        'RTCConnectionStore',
        store => {
            watched = store
            watched.addChangeListener?.(sample)
            sample()
        },
    )
}

export function unwatch() {
    stopWaiting?.()
    stopWaiting = undefined
    watched?.removeChangeListener?.(sample)
    watched = undefined
    if (ticker !== undefined) clearInterval(ticker)
    ticker = undefined
    listeners.clear()
    clock.reset()
}
