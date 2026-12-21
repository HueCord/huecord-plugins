export interface CallObservation {
    channelId: string | null
    durationMs: number
    now: number
}

export interface CallClock {
    observe(observation: CallObservation): number | null
    startedAt(): number | null
    reset(): void
}

const StaleToleranceMs = 2000

const pad = (value: number) => String(value).padStart(2, '0')

export function formatElapsed(ms: number): string {
    const total = Number.isFinite(ms) && ms > 0 ? Math.floor(ms / 1000) : 0
    const hours = Math.floor(total / 3600)
    const minutes = Math.floor((total % 3600) / 60)
    const seconds = total % 60
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
}

export function createCallClock(): CallClock {
    let channel: string | null | undefined
    let changedAt: number | null = null
    let start: number | null = null

    return {
        observe({ channelId, durationMs, now }) {
            if (channelId !== channel) {
                changedAt = channel === undefined ? null : now
                channel = channelId
                start = null
            }
            if (!channelId) return null

            if (start === null && durationMs > 0) {
                const candidate = now - durationMs
                if (
                    changedAt === null ||
                    candidate >= changedAt - StaleToleranceMs
                )
                    start = candidate
            }
            return start
        },
        startedAt: () => start,
        reset() {
            channel = undefined
            changedAt = null
            start = null
        },
    }
}
