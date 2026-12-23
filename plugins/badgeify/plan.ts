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
export const HourGoals = [1, 5, 20, 75, 150, 300, 500, 1000, 2000, 5000]

export const DailyHours = 20
export const VarietyMs = 60_000
export const HourMs = 3_600_000
export const DayMs = 24 * HourMs
const HoursPerGame = 2
const VarietyHours = VarietyMs / HourMs
const PendingMs = 3 * DayMs
const SlotMarginMs = 5 * 60_000
const Tolerance = 1e-6

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)

const since = (ledger: LedgerEntry[], from: number) =>
    ledger.filter(entry => entry.at > from)

export const usedHours = (ledger: LedgerEntry[], now: number) =>
    sum(since(ledger, now - DayMs).map(entry => entry.hours))

export const recentLedger = (ledger: LedgerEntry[], now: number) =>
    since(ledger, now - PendingMs)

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

export function amountForNow(
    queue: Amount,
    ledger: LedgerEntry[],
    now: number,
): Amount {
    const left = Math.max(0, DailyHours - usedHours(ledger, now))
    const games = Math.min(
        queue.games,
        Math.floor(left / VarietyHours + Tolerance),
    )
    const hours = Math.min(
        queue.hours,
        Math.floor(left - games * VarietyHours + Tolerance),
    )
    return { games, hours }
}

export function nextSlotAt(
    queue: Amount,
    ledger: LedgerEntry[],
    now: number,
): number {
    const slots = since(ledger, now - DayMs)
        .map(entry => entry.at + DayMs)
        .sort((a, b) => a - b)
    const free = slots.find(at => {
        const amount = amountForNow(queue, ledger, at)
        return amount.games > 0 || amount.hours > 0
    })
    return (free ?? now) + SlotMarginMs
}

export function splitHours(hours: number): number[] {
    const sessions = Array<number>(Math.floor(hours / HoursPerGame)).fill(
        HoursPerGame,
    )
    const rest = hours % HoursPerGame
    return rest ? [...sessions, rest] : sessions
}

export const daysFor = ({ games, hours }: Amount) =>
    Math.max(1, Math.ceil((games * VarietyHours + hours) / DailyHours))
