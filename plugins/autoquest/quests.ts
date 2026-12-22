import { parseTime } from './time'

export const TaskPriority = [
    'WATCH_VIDEO_ON_MOBILE',
    'WATCH_VIDEO',
    'PLAY_ON_XBOX',
    'PLAY_ON_PLAYSTATION',
    'PLAY_ON_DESKTOP',
    'PLAY_ON_DESKTOP_V2',
    'STREAM_ON_DESKTOP',
    'PLAY_ACTIVITY',
] as const

export type TaskType = (typeof TaskPriority)[number]
export type QuestKind = 'video' | 'console' | 'desktop'

export interface ListOptions {
    experimental?: boolean
}
export type QuestStatus = 'todo' | 'progress' | 'completed'
export type QuestOrder = 'orbs' | 'expiring' | 'fastest'

export interface Reward {
    type: number
    text: string
    orbs: number
}

export interface Quest {
    id: string
    name: string
    game: string | null
    kind: QuestKind
    taskType: TaskType
    taskTypes: TaskType[]
    target: number
    progress: number
    status: QuestStatus
    expiresAt: number
    enrolledAt: number | null
    reward: Reward
    trafficMetadataSealed: string | null
    applicationId: string | null
    heroUrl: string | null
    iconUrl: string | null
    colors: [string, string] | null
    platforms: number[]
    claimUntil: number | null
}

export interface QuestList {
    quests: Quest[]
    elsewhere: number
    blockedUntil: number | null
}

export const EnrollLocation = 12
export const DesktopEnrollLocation = 11

const Cdn = 'https://cdn.discordapp.com'
const FeatureDoNotDisplay = 21

const KindOf: Record<TaskType, QuestKind> = {
    WATCH_VIDEO_ON_MOBILE: 'video',
    WATCH_VIDEO: 'video',
    PLAY_ON_XBOX: 'console',
    PLAY_ON_PLAYSTATION: 'console',
    PLAY_ON_DESKTOP: 'desktop',
    PLAY_ON_DESKTOP_V2: 'desktop',
    STREAM_ON_DESKTOP: 'desktop',
    PLAY_ACTIVITY: 'desktop',
}
const ExperimentalPriority: readonly TaskType[] = [
    ...TaskPriority.filter(type => KindOf[type] === 'video'),
    ...TaskPriority.filter(type => KindOf[type] === 'desktop'),
    ...TaskPriority.filter(type => KindOf[type] === 'console'),
]

const TaskText: Record<TaskType, string> = {
    WATCH_VIDEO_ON_MOBILE: 'Vídeo de',
    WATCH_VIDEO: 'Vídeo de',
    PLAY_ON_XBOX: 'Jogar no Xbox por',
    PLAY_ON_PLAYSTATION: 'Jogar no PlayStation por',
    PLAY_ON_DESKTOP: 'Jogar no PC por',
    PLAY_ON_DESKTOP_V2: 'Jogar no PC por',
    STREAM_ON_DESKTOP: 'Transmitir no PC por',
    PLAY_ACTIVITY: 'Atividade no Discord por',
}

const isRecord = (value: unknown): value is Record<string, any> =>
    typeof value === 'object' && value !== null && !Array.isArray(value)

export function assetUrl(questId: string, value: unknown): string | null {
    if (typeof value !== 'string' || !value) return null
    if (/^https?:\/\//.test(value)) return value
    if (value.includes('/')) return `${Cdn}/${value.replace(/^\/+/, '')}`
    return `${Cdn}/assets/quests/${questId}/${value}`
}

export function rewardText(reward: any): string {
    if (!isRecord(reward)) return 'Prêmio desconhecido'
    const name = reward.messages?.name
    switch (Number(reward.type)) {
        case 4:
            return `${Number(reward.orb_quantity) || 0} Orbs`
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

export function taskLabel(taskTypes: readonly TaskType[], target: number) {
    const text =
        taskTypes.length > 1 && KindOf[taskTypes[0]!] === 'console'
            ? 'Jogar no Xbox ou PlayStation por'
            : TaskText[taskTypes[0] ?? 'WATCH_VIDEO']
    return `${text} ${duration(target)}`
}

function pickTask(taskConfig: any, anyKind: boolean) {
    const tasks = isRecord(taskConfig?.tasks) ? taskConfig.tasks : {}
    const names = Object.keys(tasks)
    if (
        String(taskConfig?.join_operator).toLowerCase() === 'and' &&
        names.length > 1
    )
        return null
    const usable = (anyKind ? ExperimentalPriority : TaskPriority).filter(
        type => {
            const target = Number(tasks[type]?.target)
            return (
                names.includes(type) &&
                (anyKind || KindOf[type] === 'video') &&
                Number.isFinite(target) &&
                target > 0
            )
        },
    )
    const first = usable[0]
    if (first) {
        const types = usable.filter(type => KindOf[type] === KindOf[first])
        const appId = tasks[first].applications?.[0]?.id ?? null
        return {
            types,
            target: Number(tasks[first].target),
            applicationId: appId == null ? null : String(appId),
        }
    }
    return names.some(
        name =>
            !(TaskPriority as readonly string[]).includes(name) ||
            (!anyKind && KindOf[name as TaskType] !== 'video'),
    )
        ? null
        : undefined
}

function anyTask(taskConfig: any) {
    const tasks = isRecord(taskConfig?.tasks)
        ? Object.values(taskConfig.tasks)
        : []
    const target = tasks
        .map((task: any) => Number(task?.target))
        .find(value => Number.isFinite(value) && value > 0)
    return {
        types: ['PLAY_ACTIVITY'] as TaskType[],
        target: target ?? 1,
        applicationId: null,
    }
}

function platformsOf(value: unknown): number[] {
    const list = (Array.isArray(value) ? value : [])
        .map(Number)
        .filter(n => Number.isInteger(n) && n >= 0)
    return list.length ? [...new Set(list)] : [0]
}

export function listQuests(
    data: any,
    now: number,
    { experimental = false }: ListOptions = {},
): QuestList {
    const excluded = new Set<string>(
        (Array.isArray(data?.excluded_quests) ? data.excluded_quests : []).map(
            (q: any) => String(q?.id),
        ),
    )
    const blocked = parseTime(data?.quest_enrollment_blocked_until)
    const blockedUntil = blocked !== null && blocked > now ? blocked : null
    const quests: Quest[] = []
    let elsewhere = 0

    for (const raw of Array.isArray(data?.quests) ? data.quests : []) {
        const config = raw?.config
        if (!isRecord(config) || raw.id == null || raw.preview) continue

        const id = String(raw.id)
        const status = isRecord(raw.user_status) ? raw.user_status : null
        const expiresAt = parseTime(config.expires_at)
        const startsAt = parseTime(config.starts_at)
        const enrolledAt = parseTime(status?.enrolled_at)
        const completed = parseTime(status?.completed_at) !== null
        const claimUntil = parseTime(config.rewards_config?.rewards_expire_at)
        const openUntil =
            completed && claimUntil !== null ? claimUntil : expiresAt

        if (excluded.has(id) || status?.claimed_at) continue
        if (openUntil === null || openUntil <= now) continue
        if (startsAt !== null && startsAt > now) continue
        if (
            (Array.isArray(config.features) ? config.features : []).some(
                (f: unknown) => Number(f) === FeatureDoNotDisplay,
            )
        )
            continue
        if (blockedUntil !== null && enrolledAt === null && !completed) continue

        const task = completed
            ? (pickTask(config.task_config_v2, true) ??
              anyTask(config.task_config_v2))
            : pickTask(config.task_config_v2, experimental)
        if (!task) {
            if (task === null && !completed) elsewhere++
            continue
        }

        const progress = completed
            ? task.target
            : Math.min(
                  task.target,
                  Math.max(0, taskProgress(status, task.types).value ?? 0),
              )
        const reward = config.rewards_config?.rewards?.[0]
        const assets = isRecord(config.assets) ? config.assets : {}
        const primary = config.colors?.primary
        const secondary = config.colors?.secondary

        quests.push({
            id,
            name:
                config.messages?.quest_name ||
                config.application?.name ||
                'Missão',
            game:
                config.messages?.game_title || config.application?.name || null,
            kind: KindOf[task.types[0]!],
            taskType: task.types[0]!,
            taskTypes: task.types,
            target: task.target,
            progress,
            status: completed
                ? 'completed'
                : enrolledAt !== null && progress > 0
                  ? 'progress'
                  : 'todo',
            expiresAt: expiresAt ?? openUntil,
            enrolledAt,
            reward: {
                type: Number(reward?.type) || 0,
                text: rewardText(reward),
                orbs: Number(reward?.orb_quantity) || 0,
            },
            trafficMetadataSealed:
                typeof raw.traffic_metadata_sealed === 'string'
                    ? raw.traffic_metadata_sealed
                    : null,
            applicationId:
                task.applicationId ??
                (config.application?.id == null
                    ? null
                    : String(config.application.id)),
            heroUrl: assetUrl(id, assets.hero),
            iconUrl: assetUrl(id, assets.game_tile_dark || assets.game_tile),
            colors:
                typeof primary === 'string' && typeof secondary === 'string'
                    ? [primary, secondary]
                    : null,
            platforms: platformsOf(config.rewards_config?.platforms),
            claimUntil,
        })
    }

    return { quests, elsewhere, blockedUntil }
}

const Comparators: Record<QuestOrder, (a: Quest, b: Quest) => number> = {
    orbs: (a, b) => b.reward.orbs - a.reward.orbs || a.expiresAt - b.expiresAt,
    expiring: (a, b) => a.expiresAt - b.expiresAt,
    fastest: (a, b) => a.target - a.progress - (b.target - b.progress),
}

export const sortQuests = (quests: Quest[], order: QuestOrder) =>
    [...quests].sort(Comparators[order])

export const enrollBody = (
    quest: Pick<Quest, 'trafficMetadataSealed'>,
    location = EnrollLocation,
) => ({
    location,
    metadata_sealed: null,
    traffic_metadata_sealed: quest.trafficMetadataSealed ?? null,
})

export const claimBody = (
    quest: Pick<Quest, 'trafficMetadataSealed'>,
    platform: number,
) => ({
    platform,
    location: EnrollLocation,
    metadata_sealed: null,
    traffic_metadata_sealed: quest.trafficMetadataSealed ?? null,
})

export function taskProgress(data: any, taskTypes: readonly TaskType[]) {
    const status = data?.progress ? data : (data?.user_status ?? data)
    let value: number | null = null
    let done = Boolean(data?.completed_at || status?.completed_at)
    const raise = (raw: unknown) => {
        const current = Number(raw)
        if (raw != null && Number.isFinite(current))
            value = Math.max(value ?? current, current)
    }
    for (const type of taskTypes) {
        const block = status?.progress?.[type]
        raise(block?.value)
        if (type === 'STREAM_ON_DESKTOP') raise(status?.stream_progress_seconds)
        if (block?.completed_at) done = true
    }
    return { value, done }
}
