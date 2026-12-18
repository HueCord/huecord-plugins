import type { Quest } from './quests'

export const pendingCount = (state: { quests: Quest[] }) => state.quests.length
