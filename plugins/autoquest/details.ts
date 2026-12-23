import { duration } from './quests'
import { daysLeft, shortDate } from './time'
import type { Quest, TaskType } from './quests'

export interface QuestDetail {
    key: 'task' | 'time' | 'deadline' | 'reward'
    icon: string
    label: string
    value: string
    highlight?: boolean
}

const Tasks: Record<TaskType, readonly [icon: string, text: string]> = {
    WATCH_VIDEO_ON_MOBILE: ['CirclePlayIcon', 'Assistir a um vídeo'],
    WATCH_VIDEO: ['CirclePlayIcon', 'Assistir a um vídeo'],
    PLAY_ON_XBOX: ['XboxNeutralIcon', 'Jogar no Xbox'],
    PLAY_ON_PLAYSTATION: ['PlaystationNeutralIcon', 'Jogar no PlayStation'],
    PLAY_ON_DESKTOP: ['GameControllerIcon', 'Jogar no PC'],
    PLAY_ON_DESKTOP_V2: ['GameControllerIcon', 'Jogar no PC'],
    STREAM_ON_DESKTOP: ['ScreenStreamIcon', 'Transmitir um jogo no PC'],
    PLAY_ACTIVITY: ['ActivitiesIcon', 'Jogar uma atividade do Discord'],
}

const RewardIcons: Record<number, string> = {
    1: 'GiftIcon',
    2: 'GameControllerIcon',
    3: 'SparklesIcon',
    4: 'OrbsIcon',
    5: 'NitroWheelIcon',
}

export function taskOf({
    kind,
    taskTypes,
}: Pick<Quest, 'kind' | 'taskTypes'>): readonly [icon: string, text: string] {
    if (kind === 'console' && taskTypes.length > 1)
        return ['GameControllerIcon', 'Jogar no Xbox ou PlayStation']
    return Tasks[taskTypes[0] ?? 'WATCH_VIDEO']
}

function deadlineText(until: number, now: number) {
    const days = daysLeft(until, now)
    const left =
        days <= 0
            ? 'acaba hoje'
            : days === 1
              ? 'falta 1 dia'
              : `faltam ${days} dias`
    return `Até ${shortDate(until)} · ${left}`
}

export function questDetails(quest: Quest, now: number): QuestDetail[] {
    const [icon, task] = taskOf(quest)
    const finished = quest.status === 'completed'
    const until = finished ? quest.claimUntil : quest.expiresAt
    return [
        { key: 'task', icon, label: 'Missão', value: task },
        ...(finished
            ? []
            : [
                  {
                      key: 'time' as const,
                      icon: 'ClockIcon',
                      label: 'Tempo',
                      value: duration(quest.target),
                  },
              ]),
        ...(until
            ? [
                  {
                      key: 'deadline' as const,
                      icon: 'CalendarIcon',
                      label: finished ? 'Coletar' : 'Prazo',
                      value: deadlineText(until, now),
                  },
              ]
            : []),
        {
            key: 'reward',
            icon: RewardIcons[quest.reward.type] ?? 'GiftIcon',
            label: 'Recompensa',
            value: quest.reward.text,
            highlight: true,
        },
    ]
}
