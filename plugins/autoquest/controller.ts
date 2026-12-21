import { FailureCooldownMs, pickNext } from './auto'
import { canAutoStart } from './block'
import { isPremiumCacheValid } from './premium'
import { listQuests } from './quests'
import { Reasons, runQuest } from './runner'
import { parseStanding } from './standing'
import type { AccountState } from './block'
import type { QuestApi, Reply } from './discord'
import type { PremiumCache } from './premium'
import type { Quest, QuestOrder } from './quests'
import type { RunResult } from './runner'

export interface Settings {
    auto: boolean
    autoUser?: string
    order: QuestOrder
    premiumCache?: PremiumCache
}

export const DefaultSettings: Settings = {
    auto: false,
    order: 'orbs',
}

export const AutoOffText =
    'A conta do Discord mudou. O modo automático foi desligado por segurança.'

const RefusalPauseText =
    'O Discord recusou 3 missões seguidas. O modo automático vai esperar 6 horas para proteger sua conta.'

export interface RunningQuest {
    quest: Quest
    progress: number
}

export interface QuestResult {
    name: string
    completed: boolean
    reason: string | null
}

export interface State {
    quests: Quest[]
    elsewhere: number
    account: AccountState
    loading: boolean
    error: string | null
    running: RunningQuest | null
    lastResult: QuestResult | null
    premium: boolean
    claiming: string[]
}

export type ClaimResult =
    | { ok: true; code: string | null }
    | { ok: false; message: string }

const RewardCode = 1

const CaptchaText =
    'O Discord pediu uma verificação. Resgate este prêmio em Missões, no Discord.'

function claimFailure(reply: Reply): string {
    const body = reply.body
    if (body?.captcha_key || body?.captcha_sitekey) return CaptchaText
    if (reply.status === 429)
        return 'O Discord pediu para esperar. Tente de novo em alguns segundos.'
    if (reply.status === 401 || reply.status === 403)
        return `O Discord recusou o resgate (HTTP ${reply.status}).`
    const errors: unknown[] = Array.isArray(body?.errors) ? body.errors : []
    const message =
        errors
            .map((error: any) => error?.message)
            .filter(Boolean)
            .join(', ') || body?.message
    return message
        ? `Não deu para resgatar: ${message}`
        : `Não deu para resgatar (HTTP ${reply.status}).`
}

export interface Clock {
    now(): number
    random(): number
    sleep(ms: number, signal: AbortSignal): Promise<void>
}

interface Options {
    api: QuestApi
    settings(): Settings
    saveSettings(change: Partial<Settings>): void
    isPremium(userId: string): Promise<boolean>
    userId(): string | undefined
    notify(text: string, ok: boolean): void
    reportError(message: string): void
    clock?: Clock
    autoTickMs?: number
}

const AutoTickMs = 60_000
const AutoRefreshMs = 10 * 60 * 1000
const PremiumRecheckMs = 30 * 60 * 1000
const StandingRecheckMs = 30 * 60 * 1000
const MaxRefusals = 3
const RefusalPauseMs = 6 * 60 * 60 * 1000
const RefusedCooldownMs = 24 * 60 * 60 * 1000

export const EmptyState: State = {
    quests: [],
    elsewhere: 0,
    account: { blockedUntil: null, standing: null, suspended: false },
    loading: false,
    error: null,
    running: null,
    lastResult: null,
    premium: false,
    claiming: [],
}

const realClock: Clock = {
    now: Date.now,
    random: Math.random,
    sleep: (ms, signal) =>
        new Promise<void>(resolve => {
            if (signal.aborted) return resolve()
            const timer = setTimeout(done, ms)
            function done() {
                clearTimeout(timer)
                signal.removeEventListener('abort', done)
                resolve()
            }
            signal.addEventListener('abort', done, { once: true })
        }),
}

export function createController(options: Options) {
    const clock = options.clock ?? realClock
    const listeners = new Set<() => void>()
    const cooling = new Map<string, number>()
    let state: State = EmptyState
    let abort: AbortController | null = null
    let owner: string | undefined
    let lastRefresh = 0
    let lastPremiumCheck = 0
    let lastStandingCheck = 0
    let halted = false
    let refusals = 0
    let pausedUntil = 0
    let ticking = false
    let disposed = false

    const set = (change: Partial<State>) => {
        state = { ...state, ...change }
        for (const listener of listeners) listener()
    }

    function turnAutoOff() {
        if (!options.settings().auto) return
        options.saveSettings({ auto: false, autoUser: undefined })
        options.notify(AutoOffText, false)
    }

    function guardAuto(user: string | undefined) {
        const { auto, autoUser } = options.settings()
        if (!auto || !user || autoUser === user) return
        if (autoUser === undefined) options.saveSettings({ autoUser: user })
        else turnAutoOff()
    }

    function followAccount() {
        const user = options.userId()
        guardAuto(user)
        if (owner !== undefined && user !== owner) {
            abort?.abort()
            cooling.clear()
            halted = false
            refusals = 0
            pausedUntil = 0
            lastStandingCheck = 0
            set({
                quests: [],
                elsewhere: 0,
                account: EmptyState.account,
                premium: false,
            })
        }
        owner = user
    }

    async function refresh() {
        if (disposed) return
        followAccount()
        if (!owner) {
            set({ error: 'Entre na sua conta do Discord para ver as missões' })
            return
        }
        if (state.loading) return
        const forUser = owner
        set({ loading: true, error: null })
        const reply = await options.api.fetchQuests()
        if (disposed) return
        if (options.userId() !== forUser) {
            set({ loading: false })
            followAccount()
            return
        }

        if (reply.status === 200) {
            const { quests, elsewhere, blockedUntil } = listQuests(
                reply.body,
                clock.now(),
            )
            halted = false
            lastRefresh = clock.now()
            set({
                quests,
                elsewhere,
                account: { ...state.account, blockedUntil },
                loading: false,
            })
            await checkStanding()
            return
        }

        if (reply.status === 401 || reply.status === 403) halted = true
        set({
            loading: false,
            error: halted
                ? `O Discord recusou o pedido (HTTP ${reply.status}). O AutoQuest ficou parado; toque em Atualizar depois de conferir sua conta`
                : `O Discord respondeu HTTP ${reply.status} ao listar as missões. Tente de novo em instantes`,
        })
    }

    async function checkStanding(force = false) {
        if (disposed || halted) return
        if (!force && clock.now() - lastStandingCheck < StandingRecheckMs)
            return
        lastStandingCheck = clock.now()
        const forUser = owner
        const reply = await options.api.fetchStanding()
        if (
            disposed ||
            options.userId() !== forUser ||
            reply.status !== 200 ||
            !reply.body
        )
            return
        set({
            account: {
                ...state.account,
                standing: parseStanding(reply.body, clock.now()),
            },
        })
    }

    function guardApi(controller: AbortController, runOwner: string): QuestApi {
        const changed = () => options.userId() !== runOwner
        const guard =
            <A extends unknown[]>(call: (...args: A) => Promise<Reply>) =>
            async (...args: A): Promise<Reply> => {
                if (changed()) {
                    controller.abort()
                    return { status: 0, body: { message: 'A conta mudou' } }
                }
                const reply = await call(...args)
                if (changed()) controller.abort()
                return reply
            }
        const { api } = options
        return {
            fetchQuests: guard(() => api.fetchQuests()),
            fetchStanding: guard(() => api.fetchStanding()),
            enroll: guard(quest => api.enroll(quest)),
            videoProgress: guard((quest, timestamp: number) =>
                api.videoProgress(quest, timestamp),
            ),
            claimReward: guard((quest, platform: number) =>
                api.claimReward(quest, platform),
            ),
            fetchRewardCode: guard(quest => api.fetchRewardCode(quest)),
        }
    }

    async function start(questId: string) {
        if (disposed) return
        followAccount()
        const runOwner = owner
        if (halted || state.running || !runOwner) return
        const quest = state.quests.find(q => q.id === questId)
        if (!quest || quest.status === 'completed' || quest.kind !== 'video')
            return

        const controller = new AbortController()
        abort = controller
        set({
            running: { quest, progress: quest.progress },
            lastResult: null,
        })
        const update = (change: Partial<RunningQuest>) => {
            if (abort === controller && state.running)
                set({ running: { ...state.running, ...change } })
        }

        let result: RunResult
        try {
            result = await runQuest(quest, {
                api: guardApi(controller, runOwner),
                now: clock.now,
                random: clock.random,
                sleep: clock.sleep,
                signal: controller.signal,
                onProgress: progress => update({ progress }),
            })
        } catch (error: any) {
            result = {
                completed: false,
                progress: quest.progress,
                reason: `Erro inesperado: ${error?.message ?? error}`,
            }
            options.reportError(
                `Falha ao fazer a missão ${quest.name}: ${error?.stack ?? error}`,
            )
        }

        if (abort === controller) abort = null
        if (disposed) return

        if (options.userId() === runOwner) {
            if (result.reason === Reasons.auth) halted = true
            if (result.reason === Reasons.suspended)
                set({ account: { ...state.account, suspended: true } })
            if (!result.completed)
                cooling.set(
                    quest.id,
                    clock.now() +
                        (result.refused
                            ? RefusedCooldownMs
                            : FailureCooldownMs),
                )
            if (!result.refused) refusals = 0
            else if (++refusals >= MaxRefusals) {
                refusals = 0
                pausedUntil = clock.now() + RefusalPauseMs
                options.notify(RefusalPauseText, false)
            }
        }

        set({
            running: null,
            lastResult: {
                name: quest.name,
                completed: result.completed,
                reason: result.reason,
            },
            quests: state.quests.map(q =>
                q.id !== quest.id
                    ? q
                    : result.completed
                      ? { ...q, status: 'completed', progress: q.target }
                      : {
                            ...q,
                            progress: Math.max(q.progress, result.progress),
                        },
            ),
        })
        options.notify(
            result.completed
                ? `Missão concluída: ${quest.name}`
                : `Missão não concluída: ${quest.name}`,
            result.completed,
        )
        if (!halted) await refresh()
    }

    async function claim(
        questId: string,
        platform: number,
    ): Promise<ClaimResult> {
        const fail = (message: string): ClaimResult => {
            options.notify(message, false)
            return { ok: false, message }
        }
        if (disposed) return fail('O AutoQuest foi desligado.')
        followAccount()
        const forUser = owner
        if (!forUser) return fail('Entre na sua conta do Discord.')
        const quest = state.quests.find(q => q.id === questId)
        if (quest?.status !== 'completed')
            return fail('Essa missão ainda não pode ser resgatada.')
        if (state.claiming.includes(questId))
            return fail('Esse prêmio já está sendo resgatado.')

        set({ claiming: [...state.claiming, questId] })
        try {
            const reply = await options.api.claimReward(quest, platform)
            if (options.userId() !== forUser)
                return fail('A conta mudou durante o resgate.')
            const failed =
                reply.status < 200 ||
                reply.status >= 300 ||
                (Array.isArray(reply.body?.errors) &&
                    reply.body.errors.length > 0)
            if (failed) return fail(claimFailure(reply))

            let code: string | null = null
            if (quest.reward.type === RewardCode) {
                const found = await options.api.fetchRewardCode(quest)
                if (
                    found.status === 200 &&
                    typeof found.body?.code === 'string'
                )
                    code = found.body.code
            }
            set({ quests: state.quests.filter(q => q.id !== questId) })
            options.notify(`Prêmio de ${quest.name} resgatado!`, true)
            void refresh()
            return { ok: true, code }
        } finally {
            set({ claiming: state.claiming.filter(id => id !== questId) })
        }
    }

    async function checkPremium(force = false) {
        const userId = options.userId()
        if (disposed || !userId) return
        const cache = options.settings().premiumCache
        if (
            !force &&
            isPremiumCacheValid(cache, userId, clock.now()) &&
            clock.now() - lastPremiumCheck < PremiumRecheckMs
        ) {
            set({ premium: cache!.premium })
            return
        }
        lastPremiumCheck = clock.now()
        try {
            const premium = await options.isPremium(userId)
            if (disposed) return
            options.saveSettings({
                premiumCache: { userId, premium, checkedAt: clock.now() },
            })
            set({ premium })
        } catch {
            set({
                premium: isPremiumCacheValid(cache, userId, clock.now())
                    ? cache!.premium
                    : false,
            })
        }
    }

    async function autoTick() {
        if (disposed || ticking) return
        ticking = true
        try {
            await tick()
        } finally {
            ticking = false
        }
    }

    async function tick() {
        followAccount()
        if (halted || !owner) return
        await checkPremium()
        const { auto, order } = options.settings()
        if (
            disposed ||
            halted ||
            !auto ||
            !state.premium ||
            state.running ||
            clock.now() < pausedUntil
        )
            return
        if (clock.now() - lastRefresh >= AutoRefreshMs) await refresh()
        const now = clock.now()
        const next = pickNext(
            state.quests.filter(
                quest =>
                    quest.kind === 'video' &&
                    quest.status !== 'completed' &&
                    canAutoStart(state.account, quest.enrolledAt !== null, now),
            ),
            order,
            cooling,
            now,
        )
        if (next) await start(next.id)
    }

    const tickMs = options.autoTickMs ?? AutoTickMs
    const timer = tickMs > 0 ? setInterval(() => void autoTick(), tickMs) : null

    return {
        getState: () => state,
        subscribe(listener: () => void) {
            listeners.add(listener)
            return () => {
                listeners.delete(listener)
            }
        },
        refresh,
        checkStanding,
        checkAccount: followAccount,
        loggedOut() {
            turnAutoOff()
            followAccount()
        },
        setAuto(auto: boolean) {
            followAccount()
            refusals = 0
            pausedUntil = 0
            options.saveSettings(
                auto && owner
                    ? { auto: true, autoUser: owner }
                    : { auto: false, autoUser: undefined },
            )
        },
        start,
        claim,
        cancel: () => abort?.abort(),
        checkPremium,
        autoTick,
        dispose() {
            disposed = true
            if (timer) clearInterval(timer)
            abort?.abort()
            listeners.clear()
        },
    }
}

export type Controller = ReturnType<typeof createController>
