export interface Phrase {
    id: string
    text: string
    emoji: string
}

export type Order = 'sequential' | 'random'

export interface Settings {
    phrases: Phrase[]
    intervalMinutes: number
    order: Order
    paused: boolean
    lastIndex: number
    lastChangedAt: number
}

export interface CustomStatus {
    text: string
    emojiId: string
    emojiName: string
    expiresAtMs: string
    createdAtMs: string
}

export const MinIntervalMinutes = 5

export const IntervalOptions = [5, 10, 15, 30, 60] as const

export const DefaultSettings: Settings = {
    phrases: [],
    intervalMinutes: 15,
    order: 'sequential',
    paused: false,
    lastIndex: -1,
    lastChangedAt: 0,
}

export const MaxTextLength = 128

export const newPhrase = (): Phrase => ({
    id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
    text: '',
    emoji: '',
})

export const usablePhrases = <P extends Omit<Phrase, 'id'>>(phrases: P[]) =>
    phrases.filter(({ text, emoji }) => text.trim() || emoji.trim())

export function nextIndex(
    last: number,
    count: number,
    order: Order,
    random: () => number = Math.random,
) {
    if (count <= 1) return 0
    if (order === 'sequential')
        return last < 0 || last >= count - 1 ? 0 : last + 1

    if (last < 0 || last >= count) return Math.floor(random() * count)

    const roll = Math.floor(random() * (count - 1))
    return roll >= last ? roll + 1 : roll
}

export function isDue(
    lastChangedAt: number,
    intervalMinutes: number,
    now: number,
) {
    const elapsed = now - lastChangedAt
    return (
        elapsed >= 0 &&
        elapsed >= Math.max(MinIntervalMinutes, intervalMinutes) * 60_000
    )
}

export const customStatusOf = (
    { text, emoji }: Omit<Phrase, 'id'>,
    now: number,
): CustomStatus => ({
    text: text.trim(),
    emojiId: '0',
    emojiName: emoji.trim(),
    expiresAtMs: '0',
    createdAtMs: String(now),
})
