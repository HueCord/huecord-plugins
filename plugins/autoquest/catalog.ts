import { parseQuests, rewardText } from './quests'
import type { Quest } from './quests'

export type QuestStatus =
    | 'todo'
    | 'progress'
    | 'completed'
    | 'claimed'
    | 'unavailable'

export interface CatalogEntry {
    id: string
    name: string
    game: string | null
    status: QuestStatus
    reason: string | null
    heroUrl: string | null
    iconUrl: string | null
    colors: [string, string] | null
    reward: string
    expiresAt: number | null
    quest: Quest | null
}

export interface Catalog {
    entries: CatalogEntry[]
    blockedUntil: number | null
}

export type GroupKey = 'progress' | 'todo' | 'completed' | 'unavailable'

export interface CatalogGroup {
    key: GroupKey
    title: string
    entries: CatalogEntry[]
}

export interface Standing {
    state: number | null
    label: string | null
    blocked: boolean
    questSuspendedUntil: number | null
}

const Cdn = 'https://cdn.discordapp.com'
const FeatureDoNotDisplay = 21
const StandingBlockState = 400

const StandingLabels: Record<number, string> = {
    100: 'Tudo certo',
    200: 'Limitada',
    300: 'Muito limitada',
    400: 'Em risco',
    500: 'Suspensa',
}

const Groups: [GroupKey, string][] = [
    ['progress', 'Em andamento'],
    ['todo', 'Para fazer'],
    ['completed', 'Concluídas'],
    ['unavailable', 'Indisponíveis'],
]

const PtMonths: Record<string, number> = {
    jan: 0,
    fev: 1,
    mar: 2,
    abr: 3,
    mai: 4,
    jun: 5,
    jul: 6,
    ago: 7,
    set: 8,
    out: 9,
    nov: 10,
    dez: 11,
}
const EnMonths: Record<string, number> = {
    jan: 0,
    feb: 1,
    mar: 2,
    apr: 3,
    may: 4,
    jun: 5,
    jul: 6,
    aug: 7,
    sep: 8,
    oct: 9,
    nov: 10,
    dec: 11,
}

const time = (value: unknown) => {
    const parsed = Date.parse(String(value ?? ''))
    return Number.isFinite(parsed) ? parsed : null
}

const pad = (value: number) => String(value).padStart(2, '0')

export const shortDate = (ms: number) => {
    const date = new Date(ms)
    return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}`
}

export function assetUrl(questId: string, value: unknown): string | null {
    if (typeof value !== 'string' || !value) return null
    if (/^https?:\/\//.test(value)) return value
    if (value.includes('/')) return `${Cdn}/${value.replace(/^\/+/, '')}`
    return `${Cdn}/assets/quests/${questId}/${value}`
}

function unavailableReason(
    raw: any,
    id: string,
    excluded: Set<string>,
    now: number,
) {
    const config = raw.config
    const expiresAt = time(config.expires_at)
    const startsAt = time(config.starts_at)
    if (excluded.has(id))
        return 'O Discord não liberou esta missão para a sua conta'
    if (expiresAt === null) return 'Missão sem data de validade'
    if (expiresAt <= now) return `Expirou em ${shortDate(expiresAt)}`
    if (startsAt !== null && startsAt > now)
        return `Começa em ${shortDate(startsAt)}`
    const tasks = config.task_config_v2?.tasks ?? {}
    if (
        String(config.task_config_v2?.join_operator).toLowerCase() === 'and' &&
        Object.keys(tasks).length > 1
    )
        return 'Exige várias tarefas ao mesmo tempo'
    return 'Só dá para fazer no console ou fora do Discord'
}

export function catalogQuests(data: any, now: number): Catalog {
    const runnable = new Map(
        parseQuests(data, now).map(quest => [quest.id, quest]),
    )
    const excluded = new Set<string>(
        (data?.excluded_quests ?? []).map((q: any) => String(q?.id)),
    )
    const entries: CatalogEntry[] = []

    for (const raw of Array.isArray(data?.quests) ? data.quests : []) {
        const config = raw?.config
        if (!config || raw.id == null || raw.preview) continue
        if (
            (config.features ?? []).some(
                (f: unknown) => Number(f) === FeatureDoNotDisplay,
            )
        )
            continue

        const id = String(raw.id)
        const status = raw.user_status
        const quest = runnable.get(id) ?? null
        const assets = config.assets ?? {}

        let state: QuestStatus
        let reason: string | null = null
        if (status?.completed_at)
            state = status.claimed_at ? 'claimed' : 'completed'
        else if (quest)
            state =
                quest.enrolledAt !== null && quest.progress > 0
                    ? 'progress'
                    : 'todo'
        else {
            state = 'unavailable'
            reason = unavailableReason(raw, id, excluded, now)
        }

        const primary = config.colors?.primary
        const secondary = config.colors?.secondary
        entries.push({
            id,
            name:
                config.messages?.quest_name ||
                config.application?.name ||
                'Missão',
            game:
                config.messages?.game_title || config.application?.name || null,
            status: state,
            reason,
            heroUrl: assetUrl(id, assets.hero),
            iconUrl: assetUrl(id, assets.game_tile_dark || assets.game_tile),
            colors:
                typeof primary === 'string' && typeof secondary === 'string'
                    ? [primary, secondary]
                    : null,
            reward: rewardText(config.rewards_config?.rewards?.[0]),
            expiresAt: time(config.expires_at),
            quest,
        })
    }

    const blockedUntil = time(data?.quest_enrollment_blocked_until)
    return {
        entries,
        blockedUntil:
            blockedUntil !== null && blockedUntil > now ? blockedUntil : null,
    }
}

export function groupCatalog(
    entries: CatalogEntry[],
    runningId: string | null,
): CatalogGroup[] {
    const keyOf = (entry: CatalogEntry): GroupKey => {
        if (entry.id === runningId) return 'progress'
        if (entry.status === 'claimed') return 'completed'
        return entry.status
    }
    return Groups.map(([key, title]) => ({
        key,
        title,
        entries: entries.filter(entry => keyOf(entry) === key),
    })).filter(group => group.entries.length > 0)
}

function suspensionEnd(text: unknown): number | null {
    const s = String(text ?? '').toLowerCase()
    if (!/(miss(ões|oes|ão|ao)|quests?)/.test(s) || !/suspen/.test(s))
        return null
    let match =
        /até\s+(\d{1,2})\s+de\s+([a-zç]{3})[a-zç]*\.?\s+de\s+(\d{4})/.exec(s)
    if (match) {
        const month = PtMonths[match[2]!]
        return month === undefined
            ? null
            : Date.UTC(Number(match[3]), month, Number(match[1]) + 1, 3)
    }
    match = /until\s+([a-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})/.exec(s)
    if (match) {
        const month = EnMonths[match[1]!]
        return month === undefined
            ? null
            : Date.UTC(Number(match[3]), month, Number(match[2]) + 1, 3)
    }
    return null
}

export function parseStanding(data: any, now: number): Standing {
    const raw = Number(data?.account_standing?.state)
    const state =
        data?.account_standing?.state != null && Number.isFinite(raw)
            ? raw
            : null
    let until = 0
    for (const classification of Array.isArray(data?.classifications)
        ? data.classifications
        : [])
        for (const action of Array.isArray(classification?.actions)
            ? classification.actions
            : [])
            for (const text of Array.isArray(action?.descriptions)
                ? action.descriptions
                : []) {
                const end = suspensionEnd(text)
                if (end !== null && end > until) until = end
            }

    return {
        state,
        label: state === null ? null : (StandingLabels[state] ?? null),
        blocked: state !== null && state >= StandingBlockState,
        questSuspendedUntil: until > now ? until : null,
    }
}
