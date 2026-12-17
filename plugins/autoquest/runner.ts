import { HeartbeatTasks, taskProgress } from './quests'
import type { Quest } from './quests'

export interface Reply {
    status: number
    body: any
}

export interface QuestApi {
    enroll(quest: Quest): Promise<Reply>
    videoProgress(quest: Quest, timestamp: number): Promise<Reply>
    heartbeat(quest: Quest, terminal: boolean): Promise<Reply>
    fetchQuests(): Promise<Reply>
    achievement(
        quest: Quest,
        signal: AbortSignal,
    ): Promise<{ ok: boolean; reason?: string }>
}

export interface RunContext {
    api: QuestApi
    now(): number
    random(): number
    sleep(ms: number, signal: AbortSignal): Promise<void>
    signal: AbortSignal
    onProgress(value: number): void
}

export interface RunResult {
    completed: boolean
    progress: number
    reason: string | null
}

const VideoStepSeconds = 14
const VideoMaxAheadSeconds = 10
const MaxVideoRejections = 12
const MaxVideoStuck = 20
const MaxHeartbeatStuck = 8
const MaxHttpErrors = 10
const MaxForbidden = 3
const AchievementConfirmTries = 5
const ErrorSuspended = 260024
const ErrorExpired = 260017

export const Reasons = {
    cancelled: 'Você cancelou a missão',
    suspended:
        'O Discord suspendeu o acesso desta conta às missões (código 260024)',
    gone: 'A missão ficou indisponível ou expirou',
    expired: 'A missão expirou',
    stuck: 'O progresso parou de avançar',
    unconfirmed: 'O Discord não marcou a missão como concluída',
} as const

const codeOf = (reply: Reply) => Number(reply.body?.code) || null
const isGone = (reply: Reply) =>
    reply.status === 404 || codeOf(reply) === ErrorExpired
const isSuspended = (reply: Reply) => codeOf(reply) === ErrorSuspended
const retryAfterMs = (reply: Reply) =>
    Math.max(0, Number(reply.body?.retry_after) || 0) * 1000
const describe = (reply: Reply) =>
    [
        `HTTP ${reply.status}`,
        codeOf(reply) && `código ${codeOf(reply)}`,
        typeof reply.body?.message === 'string' &&
            reply.body.message.slice(0, 120),
    ]
        .filter(Boolean)
        .join(' · ')

export async function runQuest(
    quest: Quest,
    ctx: RunContext,
): Promise<RunResult> {
    const { api, signal } = ctx
    const jitter = (base: number, spread = base * 0.3) =>
        base + ctx.random() * spread
    const stopped = () => signal.aborted
    const pause = (ms: number) => ctx.sleep(ms, signal)

    let progress = quest.progress
    let completed = false
    let reason: string | null = null
    let httpErrors = 0

    const track = (value: number) => {
        progress = value
        ctx.onProgress(value)
    }

    const onHttpError = async (reply: Reply, waitMs: number) => {
        if (isSuspended(reply)) return ((reason = Reasons.suspended), false)
        if (isGone(reply)) return ((reason = Reasons.gone), false)
        httpErrors++
        if (
            httpErrors >= (reply.status === 403 ? MaxForbidden : MaxHttpErrors)
        ) {
            reason = `O Discord respondeu ${describe(reply)} ${httpErrors} vez(es) seguida(s)`
            return false
        }
        await pause(
            reply.status === 429
                ? Math.max(retryAfterMs(reply), jitter(waitMs))
                : jitter(waitMs),
        )
        return true
    }

    let enrolledAt = quest.enrolledAt
    if (enrolledAt === null) {
        const reply = await api.enroll(quest)
        if (reply.status !== 200) {
            const message = isSuspended(reply)
                ? Reasons.suspended
                : isGone(reply)
                  ? Reasons.gone
                  : `Não foi possível entrar na missão (${describe(reply)})`
            return { completed: false, progress, reason: message }
        }
        enrolledAt = Date.parse(reply.body?.enrolled_at) || ctx.now()
    }

    const deadline = quest.expiresAt

    if (
        quest.taskType === 'WATCH_VIDEO' ||
        quest.taskType === 'WATCH_VIDEO_ON_MOBILE'
    ) {
        let rejections = 0
        let stuck = 0

        while (progress < quest.target && ctx.now() < deadline && !stopped()) {
            const room =
                (ctx.now() - enrolledAt) / 1000 +
                VideoMaxAheadSeconds -
                progress
            if (room < VideoStepSeconds && progress + room < quest.target) {
                await pause(Math.ceil((VideoStepSeconds - room) * 1000) + 500)
                continue
            }

            const timestamp = Math.floor(
                Math.min(
                    quest.target,
                    progress + Math.min(VideoStepSeconds + ctx.random(), room),
                ),
            )
            const reply = await api.videoProgress(quest, timestamp)

            if (reply.status === 200) {
                httpErrors = 0
                rejections = 0
                const server = taskProgress(reply.body, quest.taskType)
                if (server.done) {
                    completed = true
                    track(quest.target)
                    break
                }
                const next =
                    server.value !== null
                        ? Math.max(progress, server.value)
                        : timestamp
                if (next > progress) {
                    stuck = 0
                    track(next)
                } else if (++stuck >= MaxVideoStuck) {
                    reason = Reasons.stuck
                    break
                }
                if (progress >= quest.target) break
                await pause(jitter(1000, 1500))
                continue
            }

            if (
                (reply.status === 400 || reply.status === 429) &&
                !isGone(reply) &&
                !isSuspended(reply)
            ) {
                if (++rejections >= MaxVideoRejections) {
                    reason = `O Discord recusou o progresso do vídeo ${rejections} vezes seguidas`
                    break
                }
                await pause(
                    reply.status === 429
                        ? Math.max(retryAfterMs(reply), jitter(8000))
                        : jitter(8000),
                )
                continue
            }

            if (!(await onHttpError(reply, 8000))) break
        }
    } else if (HeartbeatTasks.has(quest.taskType)) {
        let stuck = 0
        const terminalBeat = () =>
            api.heartbeat(quest, true).catch(() => undefined)

        while (progress < quest.target && ctx.now() < deadline && !stopped()) {
            const reply = await api.heartbeat(quest, false)
            if (reply.status !== 200) {
                if (!(await onHttpError(reply, 8000))) break
                continue
            }

            httpErrors = 0
            const server = taskProgress(reply.body, quest.taskType)
            if (server.done || (server.value ?? 0) >= quest.target) {
                completed = true
                track(quest.target)
                await terminalBeat()
                break
            }

            if (server.value !== null && server.value > progress) {
                stuck = 0
                track(server.value)
            } else if (++stuck >= MaxHeartbeatStuck) {
                await terminalBeat()
                reason = Reasons.stuck
                break
            }

            await pause(jitter(24_000, 3_000))
        }
        if (!completed && stopped()) await terminalBeat()
    } else {
        const result = await api.achievement(quest, signal)
        if (result.ok) {
            for (
                let i = 0;
                i < AchievementConfirmTries && !completed && !stopped();
                i++
            ) {
                await pause(jitter(3000, 1500))
                if (!stopped() && (await isCompletedOnDiscord(api, quest.id))) {
                    completed = true
                    track(quest.target)
                }
            }
        } else reason = result.reason ?? null
    }

    if (!completed && stopped()) reason = Reasons.cancelled
    else if (!completed && !reason && ctx.now() >= deadline)
        reason = Reasons.expired

    if (
        !completed &&
        !stopped() &&
        (await isCompletedOnDiscord(api, quest.id))
    ) {
        completed = true
        reason = null
        track(quest.target)
    } else if (!completed && !reason) reason = Reasons.unconfirmed

    return { completed, progress, reason }
}

async function isCompletedOnDiscord(api: QuestApi, questId: string) {
    try {
        const reply = await api.fetchQuests()
        if (reply.status !== 200) return false
        const quest = (reply.body?.quests ?? []).find(
            (q: any) => String(q?.id) === questId,
        )
        return Boolean(quest?.user_status?.completed_at)
    } catch {
        return false
    }
}
