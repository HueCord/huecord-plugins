import type { Quest, QuestStatus } from './quests'

export interface QuestGroup {
    key: QuestStatus
    title: string
    quests: Quest[]
}

const Groups: [QuestStatus, string][] = [
    ['completed', 'Prêmios para coletar'],
    ['progress', 'Em andamento'],
    ['todo', 'Para fazer'],
]

export function groupQuests(
    quests: Quest[],
    runningId: string | null,
): QuestGroup[] {
    const keyOf = (quest: Quest): QuestStatus =>
        quest.id === runningId ? 'progress' : quest.status
    return Groups.map(([key, title]) => ({
        key,
        title,
        quests: quests.filter(quest => keyOf(quest) === key),
    })).filter(group => group.quests.length > 0)
}
