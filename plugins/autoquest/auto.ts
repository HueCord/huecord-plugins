import { sortQuests } from './quests'
import type { Quest, QuestOrder } from './quests'

export const FailureCooldownMs = 6 * 60 * 60 * 1000

export const pickNext = (
    quests: Quest[],
    order: QuestOrder,
    coolingUntil: ReadonlyMap<string, number>,
    now: number,
) =>
    sortQuests(quests, order).find(
        quest => (coolingUntil.get(quest.id) ?? 0) <= now,
    )
