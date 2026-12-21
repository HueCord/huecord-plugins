import { referenceKey } from './reference'
import type { ErrorOutcome, Reference } from './reference'

export type FetchOutcome<T> = { kind: 'found'; message: T } | ErrorOutcome

export interface QueueOptions<T> {
    fetch(reference: Reference): Promise<FetchOutcome<T>>
    onFound(reference: Reference, message: T): void
    wait(ms: number): Promise<void>
    now(): number
    intervalMs?: number
    missTtlMs?: number
    failTtlMs?: number
    maxPending?: number
    maxRetries?: number
    maxRemembered?: number
}

export interface FetchQueue {
    request(reference: Reference): boolean
    forget(reference: Reference): void
    stop(): void
    idle(): Promise<void>
}

interface Job {
    key: string
    reference: Reference
    attempts: number
}

const Defaults = {
    intervalMs: 400,
    missTtlMs: 10 * 60 * 1000,
    failTtlMs: 30 * 1000,
    maxPending: 50,
    maxRetries: 2,
    maxRemembered: 5000,
}

export function createFetchQueue<T>(options: QueueOptions<T>): FetchQueue {
    const config = { ...Defaults, ...options }
    const jobs: Job[] = []
    const queued = new Set<string>()
    const found = new Set<string>()
    const blockedUntil = new Map<string, number>()
    let running: Promise<void> | undefined
    let stopped = false

    const remember = <V>(map: Set<string> | Map<string, V>) => {
        if (map.size >= config.maxRemembered) map.clear()
    }

    const block = (key: string, ttl: number) => {
        remember(blockedUntil)
        blockedUntil.set(key, config.now() + ttl)
    }

    const isBlocked = (key: string) => {
        const until = blockedUntil.get(key)
        if (until === undefined) return false
        if (until > config.now()) return true
        blockedUntil.delete(key)
        return false
    }

    const attempt = async (job: Job): Promise<number> => {
        let outcome: FetchOutcome<T>
        try {
            outcome = await config.fetch(job.reference)
        } catch {
            outcome = { kind: 'failed' }
        }
        if (stopped) return 0
        if (outcome.kind !== 'limited' || job.attempts >= config.maxRetries)
            queued.delete(job.key)

        switch (outcome.kind) {
            case 'found':
                remember(found)
                found.add(job.key)
                config.onFound(job.reference, outcome.message)
                return config.intervalMs
            case 'missing':
                block(job.key, config.missTtlMs)
                return config.intervalMs
            case 'limited':
                if (job.attempts < config.maxRetries)
                    jobs.unshift({ ...job, attempts: job.attempts + 1 })
                else block(job.key, config.failTtlMs)
                return Math.max(outcome.retryAfterMs, config.intervalMs)
            default:
                block(job.key, config.failTtlMs)
                return config.intervalMs
        }
    }

    const drain = async () => {
        while (!stopped) {
            const job = jobs.shift()
            if (!job) break

            const delay = await attempt(job)
            if (stopped) break
            await config.wait(delay)
        }
        running = undefined
    }

    return {
        request(reference) {
            if (stopped) return false

            const key = referenceKey(reference)
            if (queued.has(key) || found.has(key) || isBlocked(key))
                return false
            if (queued.size >= config.maxPending) return false

            jobs.push({ key, reference, attempts: 0 })
            queued.add(key)
            running ??= drain()
            return true
        },
        forget(reference) {
            const key = referenceKey(reference)
            found.delete(key)
            blockedUntil.delete(key)
        },
        stop() {
            stopped = true
            jobs.length = 0
            queued.clear()
        },
        idle: () => running ?? Promise.resolve(),
    }
}
