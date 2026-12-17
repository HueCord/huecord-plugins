export const TaskPriority = [
    'PLAY_ON_DESKTOP',
    'PLAY_ON_DESKTOP_V2',
    'WATCH_VIDEO',
    'WATCH_VIDEO_ON_MOBILE',
    'STREAM_ON_DESKTOP',
    'PLAY_ACTIVITY',
    'ACHIEVEMENT_IN_ACTIVITY',
] as const

export type TaskType = (typeof TaskPriority)[number]

export type QuestOrder = 'orbs' | 'expiring' | 'fastest'

export interface Reward {
    type: number
    text: string
    orbs: number
}

export interface Quest {
    id: string
    name: string
    taskType: TaskType
    target: number
    progress: number
    applicationId: string | null
    expiresAt: number
    enrolledAt: number | null
    reward: Reward
    trafficMetadataSealed: string | null
}

export const HeartbeatTasks: ReadonlySet<TaskType> = new Set([
    'PLAY_ON_DESKTOP',
    'PLAY_ON_DESKTOP_V2',
    'STREAM_ON_DESKTOP',
    'PLAY_ACTIVITY',
])

const NoDurationTasks: ReadonlySet<TaskType> = new Set([
    'ACHIEVEMENT_IN_ACTIVITY',
])

const TaskText: Record<TaskType, string> = {
    WATCH_VIDEO: 'Vídeo de',
    WATCH_VIDEO_ON_MOBILE: 'Vídeo de',
    PLAY_ON_DESKTOP: 'Jogar por',
    PLAY_ON_DESKTOP_V2: 'Jogar por',
    STREAM_ON_DESKTOP: 'Transmitir por',
    PLAY_ACTIVITY: 'Atividade no Discord por',
    ACHIEVEMENT_IN_ACTIVITY: 'Conquista em atividade',
}

const FeatureDoNotDisplay = 21
const QuestHomeDesktop = 11
const QuestHomeMobile = 12

const time = (value: unknown) => {
    const parsed = Date.parse(String(value ?? ''))
    return Number.isFinite(parsed) ? parsed : null
}

const isTaskType = (type: string): type is TaskType =>
    (TaskPriority as readonly string[]).includes(type)

export const isMobileTask = (taskType: TaskType) =>
    taskType === 'WATCH_VIDEO_ON_MOBILE'

export function rewardText(reward: any): string {
    if (!reward) return 'Prêmio desconhecido'
    const name = reward.messages?.name
    switch (reward.type) {
        case 4:
            return `${reward.orb_quantity} Orbs`
        case 3:
            return name || 'Decoração de avatar'
        case 2:
            return name || 'Item no jogo'
        case 1:
            return name || 'Código de resgate'
        case 5:
            return (
                name ||
                (Number(reward.quantity) > 0
                    ? `${reward.quantity} dias de Nitro`
                    : 'Nitro')
            )
        default:
            return name || 'Prêmio desconhecido'
    }
}

export function duration(seconds: number) {
    const total = Math.max(0, Math.floor(seconds))
    if (total < 60) return `${total} segundos`
    const minutes = Math.floor(total / 60)
    const rest = total % 60
    return rest ? `${minutes}min ${rest}s` : `${minutes} minutos`
}

export const taskLabel = (taskType: TaskType, target: number) =>
    NoDurationTasks.has(taskType)
        ? TaskText[taskType]
        : `${TaskText[taskType]} ${duration(target)}`

function bestTask(tasks: Record<string, any>) {
    for (const type of TaskPriority)
        if (tasks[type]) return { type, data: tasks[type] }
}

export function parseQuests(data: any, now: number): Quest[] {
    const excluded = new Set(
        (data?.excluded_quests ?? []).map((q: any) => String(q?.id)),
    )
    const quests: Quest[] = []

    for (const raw of data?.quests ?? []) {
        const config = raw?.config
        if (!config || raw.id == null || raw.preview) continue

        const id = String(raw.id)
        const expiresAt = time(config.expires_at)
        const startsAt = time(config.starts_at)
        const status = raw.user_status
        const taskConfig = config.task_config_v2
        const tasks = Object.fromEntries(
            Object.entries(taskConfig?.tasks ?? {}).filter(([type]) =>
                isTaskType(type),
            ),
        )

        if (excluded.has(id) || expiresAt === null || expiresAt <= now) continue
        if (startsAt !== null && startsAt > now) continue
        if (
            (config.features ?? []).some(
                (f: unknown) => Number(f) === FeatureDoNotDisplay,
            )
        )
            continue
        if (status?.completed_at) continue
        if (
            String(taskConfig?.join_operator).toLowerCase() === 'and' &&
            Object.keys(taskConfig?.tasks ?? {}).length > 1
        )
            continue

        const task = bestTask(tasks)
        if (!task) continue

        const reward = config.rewards_config?.rewards?.[0]
        quests.push({
            id,
            name:
                config.messages?.quest_name ||
                config.application?.name ||
                'Missão',
            taskType: task.type,
            target:
                Number(task.data?.target) ||
                (NoDurationTasks.has(task.type) ? 1 : 0),
            progress: Number(status?.progress?.[task.type]?.value) || 0,
            applicationId:
                String(
                    task.data?.applications?.[0]?.id ??
                        config.application?.id ??
                        '',
                ) || null,
            expiresAt,
            enrolledAt: time(status?.enrolled_at),
            reward: {
                type: Number(reward?.type) || 0,
                text: rewardText(reward),
                orbs: Number(reward?.orb_quantity) || 0,
            },
            trafficMetadataSealed: raw.traffic_metadata_sealed ?? null,
        })
    }

    return quests
}

const Comparators: Record<QuestOrder, (a: Quest, b: Quest) => number> = {
    orbs: (a, b) => b.reward.orbs - a.reward.orbs || a.expiresAt - b.expiresAt,
    expiring: (a, b) => a.expiresAt - b.expiresAt,
    fastest: (a, b) => a.target - a.progress - (b.target - b.progress),
}

export const sortQuests = (quests: Quest[], order: QuestOrder) =>
    [...quests].sort(Comparators[order])

export const enrollBody = (
    quest: Pick<Quest, 'taskType' | 'trafficMetadataSealed'>,
) => ({
    location: isMobileTask(quest.taskType) ? QuestHomeMobile : QuestHomeDesktop,
    metadata_sealed: null,
    traffic_metadata_sealed: quest.trafficMetadataSealed ?? null,
})

export function taskProgress(data: any, taskType: TaskType) {
    const block = data?.progress?.[taskType]
    const value = Number(block?.value)
    return {
        value: Number.isFinite(value) && block?.value != null ? value : null,
        done: Boolean(
            data?.completed_at ||
                data?.user_status?.completed_at ||
                block?.completed_at,
        ),
    }
}
