import type { Amount } from './plan'

const VarietyBadgeId = 21
const TimeBadgeId = 20

function badgeCount(badge: any): number {
    const shown = String(badge?.info_label ?? '')
        .replace(/[.,\s](?=\d{3}\b)/g, '')
        .match(/\d+/)
    const count = Number(shown?.[0]) || Number(badge?.progress?.[0]?.current)
    return Number.isFinite(count) ? count : 0
}

export function readProfile(badges: any): Amount {
    const list: any[] = Array.isArray(badges) ? badges : (badges?.badges ?? [])
    const count = (id: number) =>
        badgeCount(list.find(badge => badge?.badge_id === id))
    return { games: count(VarietyBadgeId), hours: count(TimeBadgeId) }
}
