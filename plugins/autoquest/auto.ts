import { sortQuests } from './quests'
import type { Quest, QuestOrder } from './quests'

export const FailureCooldownMs = 6 * 60 * 60 * 1000

const RetryStepsMs = [2, 5, 15, 30].map(minutes => minutes * 60 * 1000)

export const retryDelay = (failures: number) =>
    RetryStepsMs[Math.min(failures, RetryStepsMs.length) - 1]!

export const isAutomatic = ({ kind }: Pick<Quest, 'kind'>, pc: boolean) =>
    kind === 'video' || (kind === 'desktop' && pc)

export const pickNext = (
    quests: Quest[],
    order: QuestOrder,
    coolingUntil: ReadonlyMap<string, number>,
    now: number,
) =>
    sortQuests(quests, order).find(
        quest => (coolingUntil.get(quest.id) ?? 0) <= now,
    )
