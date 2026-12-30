import { changeEntry, dueEntry, settle } from './entries'
import type { Entry, Outcome } from './entries'

export interface SchedulerDeps {
    entries(): Entry[]
    save(entries: Entry[]): void
    send(entry: Entry): Promise<Outcome>
    userId(): string | undefined
    isConnected(): boolean
    now(): number
}

export function createScheduler(deps: SchedulerDeps) {
    let isSending = false
    let isClosed = false

    async function deliver(entry: Entry) {
        if (isSending || isClosed) return null
        isSending = true
        try {
            const outcome = await deps.send(entry)
            if (!isClosed)
                deps.save(
                    changeEntry(
                        deps.entries(),
                        entry.id,
                        settle(outcome, deps.now()),
                    ),
                )
            return outcome
        } finally {
            isSending = false
        }
    }

    return {
        async tick() {
            const userId = deps.userId()
            if (!userId || !deps.isConnected()) return null
            const entry = dueEntry(deps.entries(), userId, deps.now())
            return entry ? deliver(entry) : null
        },
        async sendNow(id: string) {
            const entry = deps.entries().find(item => item.id === id)
            return entry && entry.userId === deps.userId() && deps.isConnected()
                ? deliver(entry)
                : null
        },
        close() {
            isClosed = true
        },
    }
}

export type Scheduler = ReturnType<typeof createScheduler>
