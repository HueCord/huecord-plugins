import { taskProgress } from './quests'
import type { DesktopApi } from './desktop'
import type { QuestApi, Reply } from './discord'
import type { Quest } from './quests'

export interface RunContext {
    api: QuestApi
    now(): number
    random(): number
    sleep(ms: number, signal: AbortSignal): Promise<void>
    signal: AbortSignal
    onProgress(value: number): void
    onNote(text: string): void
    desktop?: DesktopApi
}

export interface RunResult {
    completed: boolean
    progress: number
    reason: string | null
    refused?: boolean
}

const VideoStepMs = 10_000
const VideoStepSpreadMs = 4_000
const ConsolePollMs = 60_000
const ConsolePollSpreadMs = 15_000
const ConsoleIdlePolls = 20
const MaxVideoRejections = 12
const MaxVideoStuck = 20
const MaxHeartbeatStuck = 8
const HeartbeatMs = 24_000
const HeartbeatSpreadMs = 3_000
const MaxHttpErrors = 6
const MaxRateLimits = 30
const ErrorSuspended = 260024
const ErrorExpired = 260017

export const Reasons = {
    cancelled: 'Você cancelou a missão',
    auth: 'O Discord recusou o acesso. O AutoQuest parou na hora para proteger sua conta',
    suspended:
        'O Discord suspendeu o acesso desta conta às missões (código 260024)',
    gone: 'A missão ficou indisponível ou expirou',
    expired: 'A missão expirou',
    stuck: 'O progresso parou de avançar',
    desktopOff:
        'Ative "Missões de PC e console (experimental)" para fazer esta missão',
    consoleIdle:
        'O Discord não viu você jogando no console por mais de 20 minutos',
    unconfirmed: 'O Discord não marcou a missão como concluída',
} as const

const Platform: Record<string, string> = {
    PLAY_ON_XBOX: 'Xbox',
    PLAY_ON_PLAYSTATION: 'PlayStation',
}

const FinalChecksMs = [5_000, 10_000]

const platformOf = (quest: Quest) =>
    quest.taskTypes
        .map(type => Platform[type])
        .filter(Boolean)
        .join(' ou ') || 'console'

const codeOf = (reply: Reply) => Number(reply.body?.code) || null
const retryAfterMs = (reply: Reply) =>
    Math.max(0, Number(reply.body?.retry_after) || 0) * 1000

export const describe = (reply: Reply) =>
    [
        `HTTP ${reply.status}`,
        codeOf(reply) && `código ${codeOf(reply)}`,
        typeof reply.body?.message === 'string' &&
            reply.body.message.slice(0, 120),
    ]
        .filter(Boolean)
        .join(' · ')

function fatalReason(reply: Reply) {
    if (codeOf(reply) === ErrorSuspended) return Reasons.suspended
    if (reply.status === 401 || reply.status === 403) return Reasons.auth
    if (reply.status === 404 || codeOf(reply) === ErrorExpired)
        return Reasons.gone
    return null
}

function hintText(body: any) {
    const hints = [
        ...(Array.isArray(body?.error_hints_v2) ? body.error_hints_v2 : []).map(
            (hint: any) => hint?.message,
        ),
        ...(Array.isArray(body?.error_hints) ? body.error_hints : []).filter(
            (hint: unknown) => typeof hint === 'string' && hint.includes(' '),
        ),
    ].filter(
        (text: unknown): text is string =>
            typeof text === 'string' && !!text.trim(),
    )
    return hints.length ? [...new Set(hints)].join(' ') : null
}

export async function runQuest(
    quest: Quest,
    ctx: RunContext,
): Promise<RunResult> {
    const { api, signal } = ctx
    const stopped = () => signal.aborted
    const pause = (ms: number) => ctx.sleep(ms, signal)
    const jitter = (base: number, spread = base * 0.3) =>
        base + ctx.random() * spread

    let progress = quest.progress
    let completed = false
    let reason: string | null = null
    let fatal = false
    let httpErrors = 0
    let rejections = 0
    let rateLimits = 0

    const track = (value: number) => {
        progress = Math.min(quest.target, value)
        ctx.onProgress(progress)
    }

    const fail = (text: string, isFatal = false) => {
        reason = text
        fatal = isFatal
        return false
    }

    const recover = async (reply: Reply, rejectable: boolean) => {
        const hard = fatalReason(reply)
        if (hard) return fail(hard, true)
        if (reply.status === 429) {
            if (++rateLimits > MaxRateLimits)
                return fail(`O Discord limitou os pedidos (${describe(reply)})`)
            await pause(Math.max(retryAfterMs(reply), jitter(5_000)))
            return true
        }
        if (rejectable && reply.status === 400) {
            if (++rejections >= MaxVideoRejections)
                return fail(
                    `O Discord recusou o progresso ${rejections} vezes seguidas (${describe(reply)})`,
                )
            await pause(jitter(8_000))
            return true
        }
        if (++httpErrors >= MaxHttpErrors)
            return fail(
                `O Discord respondeu ${describe(reply)} ${httpErrors} vezes seguidas`,
            )
        await pause(jitter(5_000 * httpErrors))
        return true
    }

    const desktop = ctx.desktop
    if (quest.kind === 'desktop' && !desktop)
        return { completed: false, progress, reason: Reasons.desktopOff }

    if (quest.enrolledAt === null) {
        const reply = await api.enroll(quest)
        if (reply.status !== 200) {
            const hard = fatalReason(reply)
            if (hard) return { completed: false, progress, reason: hard }
            if (stopped())
                return { completed: false, progress, reason: Reasons.cancelled }
            return {
                completed: false,
                progress,
                reason: `Não foi possível aceitar a missão (${describe(reply)})`,
                refused:
                    reply.status >= 400 &&
                    reply.status < 500 &&
                    reply.status !== 429,
            }
        }
        if (stopped())
            return { completed: false, progress, reason: Reasons.cancelled }
    }

    const deadline = quest.expiresAt
    const active = () =>
        !completed && !reason && !stopped() && ctx.now() < deadline

    if (quest.kind === 'video') {
        let mark = ctx.now()
        let stuck = 0

        while (progress < quest.target && active()) {
            await pause(jitter(VideoStepMs, VideoStepSpreadMs))
            if (stopped()) break

            const sentAt = ctx.now()
            const timestamp = Math.min(
                quest.target,
                Math.floor(progress + (sentAt - mark) / 1000),
            )
            if (timestamp <= progress) continue

            const reply = await api.videoProgress(quest, timestamp)
            if (reply.status !== 200) {
                if (!(await recover(reply, true))) break
                continue
            }

            httpErrors = 0
            rejections = 0
            rateLimits = 0
            mark = sentAt
            const server = taskProgress(reply.body, quest.taskTypes)
            if (server.done) {
                completed = true
                track(quest.target)
                break
            }
            const next = server.value ?? timestamp
            if (next > progress) {
                stuck = 0
                track(next)
            } else if (++stuck >= MaxVideoStuck) fail(Reasons.stuck)
        }
    } else if (quest.kind === 'desktop' && desktop) {
        let stuck = 0
        let opened = false
        const close = () =>
            desktop.heartbeat(quest, true).catch(() => undefined)

        while (progress < quest.target && active()) {
            const reply = await desktop.heartbeat(quest, false)
            if (reply.status !== 200) {
                if (!(await recover(reply, false))) break
                continue
            }

            opened = true
            httpErrors = 0
            rateLimits = 0
            const server = taskProgress(reply.body, quest.taskTypes)
            if (server.done || (server.value ?? 0) >= quest.target) {
                completed = true
                track(quest.target)
                await close()
                break
            }
            if (server.value !== null && server.value > progress) {
                stuck = 0
                track(server.value)
            } else if (++stuck >= MaxHeartbeatStuck) {
                fail(Reasons.stuck)
                break
            }
            await pause(jitter(HeartbeatMs, HeartbeatSpreadMs))
        }

        if (!completed && opened && !fatal) await close()
    } else {
        const platform = platformOf(quest)
        const started = await api.consoleStart(quest)

        if (started.status !== 200) {
            const hard = fatalReason(started)
            fail(
                hard ??
                    hintText(started.body) ??
                    `Não deu para começar a missão no ${platform} (${describe(started)})`,
                true,
            )
        } else if (started.body?.started !== true) {
            fail(
                hintText(started.body) ??
                    `O Discord só conta missões de console com você jogando de verdade no ${platform}, com a conta conectada ao Discord`,
                true,
            )
        } else {
            ctx.onNote(
                `Pronto! Jogue no ${platform}: o Discord está contando o tempo`,
            )
            const initial = taskProgress(
                started.body.quest_user_status,
                quest.taskTypes,
            )
            if (initial.done) {
                completed = true
                track(quest.target)
            } else if (initial.value !== null && initial.value > progress)
                track(initial.value)

            let idle = 0
            while (progress < quest.target && active()) {
                await pause(jitter(ConsolePollMs, ConsolePollSpreadMs))
                if (stopped()) break

                const reply = await api.fetchQuests()
                if (reply.status !== 200) {
                    if (!(await recover(reply, false))) break
                    continue
                }
                httpErrors = 0
                rateLimits = 0

                const raw = (
                    Array.isArray(reply.body?.quests) ? reply.body.quests : []
                ).find((q: any) => String(q?.id) === quest.id)
                if (!raw) {
                    fail(Reasons.gone)
                    break
                }
                const server = taskProgress(raw.user_status, quest.taskTypes)
                if (server.done) {
                    completed = true
                    track(quest.target)
                    break
                }
                if (server.value !== null && server.value > progress) {
                    idle = 0
                    track(server.value)
                } else if (++idle >= ConsoleIdlePolls) fail(Reasons.consoleIdle)
            }

            if (!completed && !fatal)
                await api.consoleStop(quest).catch(() => undefined)
        }
    }

    if (!completed && stopped())
        return { completed, progress, reason: Reasons.cancelled }
    if (!completed && !reason && ctx.now() >= deadline) reason = Reasons.expired

    if (!completed && !fatal)
        for (const wait of FinalChecksMs) {
            await pause(jitter(wait, 1_000))
            if (stopped())
                return { completed, progress, reason: Reasons.cancelled }
            if (await isCompletedOnDiscord(api, quest.id)) {
                track(quest.target)
                return { completed: true, progress, reason: null }
            }
        }

    return {
        completed,
        progress,
        reason: completed ? null : (reason ?? Reasons.unconfirmed),
    }
}

async function isCompletedOnDiscord(api: QuestApi, questId: string) {
    const reply = await api.fetchQuests().catch(() => null)
    if (reply?.status !== 200 || !Array.isArray(reply.body?.quests))
        return false
    const quest = reply.body.quests.find((q: any) => String(q?.id) === questId)
    return Boolean(quest?.user_status?.completed_at)
}
