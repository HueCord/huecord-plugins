import type { Amount } from './plan'

export type House = 1 | 2 | 3

export interface Profile extends Amount {
    house: House | null
}

export const Houses: [house: House, name: string][] = [
    [1, 'Bravery'],
    [2, 'Brilliance'],
    [3, 'Balance'],
]

const HouseFlags: [house: House, flag: number][] = [
    [1, 64],
    [2, 128],
    [3, 256],
]

const VarietyBadgeId = 21
const TimeBadgeId = 20

function badgeCount(badge: any): number {
    const shown = String(badge?.info_label ?? '')
        .replace(/[.,\s](?=\d{3}\b)/g, '')
        .match(/\d+/)
    const count = Number(shown?.[0]) || Number(badge?.progress?.[0]?.current)
    return Number.isFinite(count) ? count : 0
}

export function readProfile(user: any, badges: any): Profile {
    const list: any[] = Array.isArray(badges) ? badges : (badges?.badges ?? [])
    const count = (id: number) =>
        badgeCount(list.find(badge => badge?.badge_id === id))
    const flags = Number(user?.public_flags) || 0
    return {
        games: count(VarietyBadgeId),
        hours: count(TimeBadgeId),
        house: HouseFlags.find(([, flag]) => flags & flag)?.[0] ?? null,
    }
}
