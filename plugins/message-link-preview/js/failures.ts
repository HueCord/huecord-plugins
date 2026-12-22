export const RetryAfterMs = 30_000

export function createFailures(now: () => number = Date.now) {
    const failures = new Map<string, { reason: string; until: number }>()

    return {
        get(messageId: string) {
            const failure = failures.get(messageId)
            if (!failure) return undefined
            if (failure.until > now()) return failure.reason
            failures.delete(messageId)
            return undefined
        },
        set(messageId: string, reason: string, temporary = false) {
            failures.set(messageId, {
                reason,
                until: temporary
                    ? now() + RetryAfterMs
                    : Number.POSITIVE_INFINITY,
            })
        },
        clear: () => failures.clear(),
    }
}
