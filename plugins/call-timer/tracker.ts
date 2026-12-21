import { Stores } from '@huecord/discord/flux'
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

const rtc = () =>
    Stores.RTCConnectionStore as unknown as
        | Partial<RTCConnectionStore>
        | undefined

export function sample() {
    const store = rtc()
    const duration = Number(store?.getDuration?.() ?? 0)
    clock.observe({
        channelId: store?.getChannelId?.() ?? null,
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
    const store = rtc()
    if (!store?.addChangeListener) return
    watched = store
    store.addChangeListener(sample)
    sample()
}

export function unwatch() {
    watched?.removeChangeListener?.(sample)
    watched = undefined
    if (ticker !== undefined) clearInterval(ticker)
    ticker = undefined
    listeners.clear()
    clock.reset()
}
