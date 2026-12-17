import type { Quest } from './quests'

export const pendingCount = (state: { quests: Quest[] }) =>
    state.quests.filter(quest => quest.status !== 'completed').length
