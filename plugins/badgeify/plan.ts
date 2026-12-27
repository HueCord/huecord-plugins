export interface LedgerEntry {
    at: number
    hours: number
    games: number
}

export interface Amount {
    games: number
    hours: number
}

export const GameGoals = [2, 5, 10, 15, 20, 30, 40, 60, 80, 100]
export const HourGoals = [
    1, 3, 5, 10, 20, 35, 50, 75, 100, 150, 200, 300, 400, 500, 750, 1000, 1500,
    2000, 3000, 4000, 5000,
]
export const MaxHours = 5000

export const DailyHours = 24
export const VarietyMs = 60_000
export const HourMs = 3_600_000
export const DayMs = 24 * HourMs
const HoursPerSession = 2
export const MaxWaitMs = HoursPerSession * HourMs
const PendingMs = 3 * DayMs
const Tolerance = 1e-6

export function parseGoal(text: string, current: number, max: number) {
    const goal = Number(text.replace(/\D/g, ''))
    return goal > current && goal <= max ? goal : 0
}

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)

export const recentLedger = (ledger: LedgerEntry[], now: number) =>
    ledger.filter(entry => entry.at > now - PendingMs)

export function missingFor(
    goal: Amount,
    current: Amount,
    ledger: LedgerEntry[],
    now: number,
): Amount {
    const pending = recentLedger(ledger, now)
    const missing = (key: keyof Amount) =>
        goal[key]
            ? Math.max(
                  0,
                  Math.ceil(
                      goal[key] -
                          current[key] -
                          sum(pending.map(entry => entry[key])) -
                          Tolerance,
                  ),
              )
            : 0
    return { games: missing('games'), hours: missing('hours') }
}

export const freeSince = (ledger: LedgerEntry[], now: number) =>
    Math.max(
        now - DayMs,
        ...ledger.filter(entry => entry.hours > 0).map(entry => entry.at),
    )

export function amountForNow(
    queue: Amount,
    ledger: LedgerEntry[],
    now: number,
): Amount {
    const free = Math.max(0, now - freeSince(ledger, now)) / HourMs
    return {
        games: queue.games,
        hours: Math.min(queue.hours, Math.floor(free + Tolerance)),
    }
}

export const nextSlotAt = (queue: Amount, ledger: LedgerEntry[], now: number) =>
    Math.max(
        now,
        freeSince(ledger, now) +
            Math.min(queue.hours, HoursPerSession) * HourMs,
    )

export function splitHours(hours: number): number[] {
    const sessions = Array<number>(Math.floor(hours / HoursPerSession)).fill(
        HoursPerSession,
    )
    const rest = hours % HoursPerSession
    return rest ? [...sessions, rest] : sessions
}

export const daysFor = ({ hours }: Amount) =>
    Math.max(1, Math.ceil(hours / DailyHours))
