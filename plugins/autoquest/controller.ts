import { FailureCooldownMs, isAutomatic, pickNext, retryDelay } from './auto'
import { canAutoStart } from './block'
import { isPremiumCacheValid } from './premium'
import { listQuests } from './quests'
import { Reasons, runQuest } from './runner'
import { parseStanding } from './standing'
import type { AccountState } from './block'
import type { DesktopApi } from './desktop'
import type { QuestApi, Reply } from './discord'
import type { PremiumCache } from './premium'
import type { Quest, QuestOrder } from './quests'
import type { RunResult } from './runner'

export interface Settings {
    auto: boolean
    autoClaim: boolean
    autoUser?: string
    experimental: boolean
    order: QuestOrder
    premiumCache?: PremiumCache
}

export const DefaultSettings: Settings = {
    auto: false,
    autoClaim: false,
    experimental: false,
    order: 'orbs',
}

export const AutoOffText =
    'A conta do Discord mudou. O modo automático e a coleta automática foram desligados por segurança.'

const RefusalPauseText =
    'O Discord recusou 3 missões seguidas. O modo automático vai esperar 6 horas para proteger sua conta.'

export interface RunningQuest {
    quest: Quest
    progress: number
    syncedAt: number
    moving: boolean
    note: string | null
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
    waiting: Readonly<Record<string, number>>
    pausedUntil: number
}

export type ClaimResult =
    | { ok: true; code: string | null }
    | { ok: false; message: string; pauseMs?: number }

const RewardCode = 1

const CaptchaText =
    'O Discord pediu uma verificação. Resgate este prêmio em Missões, no Discord.'

const UnfinishedCaptchaText =
    'A verificação do Discord não foi concluída. Toque em Coletar prêmio para tentar de novo.'

function claimPause({ status, body }: Reply) {
    if (body?.captcha_unfinished || body?.captcha_key) return CaptchaPauseMs
    if (status === 429)
        return Math.max(
            RateLimitPauseMs,
            (Number(body?.retry_after) || 0) * 1000,
        )
    return undefined
}

function claimFailure(reply: Reply): string {
    const body = reply.body
    if (body?.captcha_unfinished) return UnfinishedCaptchaText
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
    desktop?: DesktopApi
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
const FailedRefreshMs = 5 * 60 * 1000
const PremiumRetryMs = 10 * 60 * 1000
const PremiumRecheckMs = 30 * 60 * 1000
const StandingRecheckMs = 30 * 60 * 1000
const MaxRefusals = 3
const RefusalPauseMs = 6 * 60 * 60 * 1000
const RefusedCooldownMs = 24 * 60 * 60 * 1000
const ClaimRetryMs = 6 * 60 * 60 * 1000
const CaptchaPauseMs = 60 * 60 * 1000
const RateLimitPauseMs = 60_000
const RestMs = 2_000
const RestSpreadMs = 3_000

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
    waiting: {},
    pausedUntil: 0,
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
    const dropped = new Map<string, number>()
    const refused = new Set<string>()
    const claimCooling = new Map<string, number>()
    const claimed = new Set<string>()
    const finished = new Set<string>()
    const lifetime = new AbortController()
    let state: State = EmptyState
    let abort: AbortController | null = null
    let owner: string | undefined
    let nextRefresh = 0
    let loadedFor: string | undefined
    let premiumRetry: { userId: string; at: number } | undefined
    let lastPremiumCheck = 0
    let lastStandingCheck = 0
    let halted = false
    let refusals = 0
    let haltRetryAt = 0
    let refreshing: Promise<void> | null = null
    let claimsPausedUntil = 0
    let ticking = false
    let claiming: Promise<void> | null = null
    let working = false
    let disposed = false

    const set = (change: Partial<State>) => {
        state = { ...state, ...change }
        for (const listener of listeners) listener()
    }

    const showWaiting = () => set({ waiting: Object.fromEntries(cooling) })

    function retryNow(ids: Iterable<string>) {
        for (const id of [...ids]) cooling.delete(id)
        showWaiting()
    }

    const experimental = () => options.settings().experimental === true

    const automated = () => {
        const { auto, autoClaim } = options.settings()
        return auto || autoClaim
    }

    function turnAutoOff() {
        if (!automated()) return
        options.saveSettings({
            auto: false,
            autoClaim: false,
            autoUser: undefined,
        })
        options.notify(AutoOffText, false)
    }

    function guardAuto(user: string | undefined) {
        const { autoUser } = options.settings()
        if (!automated() || !user || autoUser === user) return
        if (autoUser === undefined) options.saveSettings({ autoUser: user })
        else turnAutoOff()
    }

    function saveAutomation(
        change: Pick<Partial<Settings>, 'auto' | 'autoClaim'>,
    ) {
        followAccount()
        const next = { ...options.settings(), ...change }
        const on = (next.auto || next.autoClaim) && owner
        options.saveSettings({
            auto: Boolean(on && next.auto),
            autoClaim: Boolean(on && next.autoClaim),
            autoUser: on ? owner : undefined,
        })
        refusals = 0
        claimsPausedUntil = 0
        if (change.auto) {
            dropped.clear()
            retryNow([...cooling.keys()].filter(id => !refused.has(id)))
        }
        set({ pausedUntil: 0 })
    }

    function followAccount() {
        const user = options.userId()
        guardAuto(user)
        if (owner !== undefined && user !== owner) {
            abort?.abort()
            cooling.clear()
            dropped.clear()
            refused.clear()
            claimCooling.clear()
            claimed.clear()
            finished.clear()
            halted = false
            refusals = 0
            haltRetryAt = 0
            claimsPausedUntil = 0
            lastStandingCheck = 0
            nextRefresh = 0
            loadedFor = undefined
            set({
                quests: [],
                elsewhere: 0,
                account: EmptyState.account,
                premium: false,
                waiting: {},
                pausedUntil: 0,
            })
        }
        owner = user
    }

    const withLocalResults = (quests: Quest[]) =>
        quests
            .filter(quest => !claimed.has(quest.id))
            .map(quest =>
                finished.has(quest.id) && quest.status !== 'completed'
                    ? {
                          ...quest,
                          status: 'completed' as const,
                          progress: quest.target,
                      }
                    : quest,
            )

    function refresh() {
        refreshing ??= loadQuests().finally(() => {
            refreshing = null
        })
        return refreshing
    }

    async function loadQuests() {
        if (disposed) return
        followAccount()
        if (!owner) {
            set({ error: 'Entre na sua conta do Discord para ver as missões' })
            return
        }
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
                { experimental: experimental() },
            )
            halted = false
            loadedFor = forUser
            nextRefresh = clock.now() + AutoRefreshMs
            set({
                quests: withLocalResults(quests),
                elsewhere,
                account: { ...state.account, blockedUntil },
                loading: false,
            })
            await checkStanding()
            return
        }

        nextRefresh =
            clock.now() +
            Math.max(
                FailedRefreshMs,
                (Number(reply.body?.retry_after) || 0) * 1000,
            )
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

    function guardApi(
        controller: AbortController,
        runOwner: string,
    ): { api: QuestApi; desktop?: DesktopApi } {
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
        const { api, desktop } = options
        const guarded: QuestApi = {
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
            consoleStart: guard(quest => api.consoleStart(quest)),
            consoleStop: guard(quest => api.consoleStop(quest)),
        }
        return {
            api: guarded,
            desktop:
                desktop && experimental()
                    ? {
                          enroll: guard(quest => desktop.enroll(quest)),
                          heartbeat: guard(
                              (quest, terminal: boolean, shape?: number) =>
                                  desktop.heartbeat(quest, terminal, shape),
                          ),
                      }
                    : undefined,
        }
    }

    const cooldownOf = (quest: Quest, result: RunResult) =>
        result.temporary
            ? retryDelay(dropped.get(quest.id) ?? 1)
            : result.refused
              ? RefusedCooldownMs
              : FailureCooldownMs

    async function start(questId: string) {
        if (disposed) return
        followAccount()
        const runOwner = owner
        if (halted || state.running || !runOwner) return
        const quest = state.quests.find(q => q.id === questId)
        if (!quest || quest.status === 'completed') return
        if (quest.kind !== 'video' && !experimental()) return

        const controller = new AbortController()
        abort = controller
        set({
            running: {
                quest,
                progress: quest.progress,
                syncedAt: clock.now(),
                moving: false,
                note: null,
            },
            lastResult: null,
        })
        const update = (change: Partial<RunningQuest>) => {
            if (abort === controller && state.running)
                set({ running: { ...state.running, ...change } })
        }

        let result: RunResult
        try {
            result = await runQuest(quest, {
                ...guardApi(controller, runOwner),
                now: clock.now,
                random: clock.random,
                sleep: clock.sleep,
                signal: controller.signal,
                onProgress: progress =>
                    update({ progress, syncedAt: clock.now(), moving: true }),
                onSync: moving => update({ syncedAt: clock.now(), moving }),
                onNote: note => update({ note }),
            })
        } catch (error: any) {
            result = {
                completed: false,
                progress: quest.progress,
                reason: `Erro inesperado: ${error?.message ?? error}`,
                temporary: true,
            }
            options.reportError(
                `Falha ao fazer a missão ${quest.name}: ${error?.stack ?? error}`,
            )
        }

        if (abort === controller) abort = null
        if (disposed) return

        if (options.userId() === runOwner) {
            if (result.completed) finished.add(quest.id)
            if (result.reason === Reasons.auth) halted = true
            if (result.reason === Reasons.suspended)
                set({ account: { ...state.account, suspended: true } })
            if (result.temporary)
                dropped.set(quest.id, (dropped.get(quest.id) ?? 0) + 1)
            else dropped.delete(quest.id)
            if (result.refused) refused.add(quest.id)
            else refused.delete(quest.id)
            if (result.completed) cooling.delete(quest.id)
            else cooling.set(quest.id, clock.now() + cooldownOf(quest, result))
            showWaiting()
            if (!result.refused) refusals = 0
            else if (++refusals >= MaxRefusals) {
                refusals = 0
                set({ pausedUntil: clock.now() + RefusalPauseMs })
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
        const fail = (message: string, pauseMs?: number): ClaimResult => {
            options.notify(message, false)
            return { ok: false, message, ...(pauseMs ? { pauseMs } : {}) }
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
            if (failed) return fail(claimFailure(reply), claimPause(reply))

            let code: string | null = null
            if (quest.reward.type === RewardCode) {
                const found = await options.api.fetchRewardCode(quest)
                if (
                    found.status === 200 &&
                    typeof found.body?.code === 'string'
                )
                    code = found.body.code
            }
            claimed.add(questId)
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
        if (
            !force &&
            premiumRetry?.userId === userId &&
            clock.now() < premiumRetry.at
        )
            return
        lastPremiumCheck = clock.now()
        premiumRetry = undefined
        try {
            const premium = await options.isPremium(userId)
            if (disposed || options.userId() !== userId) return
            options.saveSettings({
                premiumCache: { userId, premium, checkedAt: clock.now() },
            })
            set({ premium })
        } catch {
            if (disposed || options.userId() !== userId) return
            premiumRetry = { userId, at: clock.now() + PremiumRetryMs }
            set({
                premium: isPremiumCacheValid(cache, userId, clock.now())
                    ? cache!.premium
                    : false,
            })
        }
    }

    const rest = () =>
        clock.sleep(RestMs + clock.random() * RestSpreadMs, lifetime.signal)

    async function prepare() {
        followAccount()
        if (halted || !owner) return false
        await checkPremium()
        if (disposed || halted || !state.premium || !automated()) return false
        if (clock.now() >= nextRefresh) await refresh()
        return !disposed && !halted
    }

    async function claimNext() {
        followAccount()
        const now = clock.now()
        if (
            disposed ||
            halted ||
            !state.premium ||
            !options.settings().autoClaim ||
            now < claimsPausedUntil
        )
            return false
        const quest = state.quests.find(
            q =>
                q.status === 'completed' &&
                q.platforms.length < 2 &&
                !state.claiming.includes(q.id) &&
                (claimCooling.get(q.id) ?? 0) <= now,
        )
        if (!quest) return false
        const result = await claim(quest.id, quest.platforms[0] ?? 0)
        if (result.ok) return true
        if (result.pauseMs) claimsPausedUntil = clock.now() + result.pauseMs
        else claimCooling.set(quest.id, clock.now() + ClaimRetryMs)
        return true
    }

    function claimAll() {
        claiming ??= (async () => {
            try {
                while (await claimNext()) await rest()
            } finally {
                claiming = null
            }
        })()
        return claiming
    }

    async function startNext() {
        followAccount()
        const { auto, order } = options.settings()
        const now = clock.now()
        if (
            disposed ||
            halted ||
            !auto ||
            !state.premium ||
            state.running ||
            now < state.pausedUntil
        )
            return false
        const pc = experimental() && !!options.desktop
        const next = pickNext(
            state.quests.filter(
                quest =>
                    isAutomatic(quest, pc) &&
                    quest.status !== 'completed' &&
                    canAutoStart(state.account, quest.enrolledAt !== null, now),
            ),
            order,
            cooling,
            now,
        )
        if (!next) return false
        await start(next.id)
        return true
    }

    async function workAll() {
        if (working) return
        working = true
        try {
            while (await startNext()) {
                void claimAll()
                await rest()
            }
        } finally {
            working = false
        }
    }

    async function autoTick() {
        if (disposed || ticking) return
        ticking = true
        let ready = false
        try {
            ready = await prepare()
        } finally {
            ticking = false
        }
        if (!ready) return
        await Promise.all([claimAll(), workAll()])
        await claimAll()
    }

    async function resumed() {
        if (disposed || !automated()) return
        retryNow(dropped.keys())
        await autoTick()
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
        async connected() {
            if (disposed) return
            followAccount()
            if (!owner) return
            if (halted) {
                if (clock.now() < haltRetryAt) return
                haltRetryAt = clock.now() + FailedRefreshMs
                await refresh()
            } else if (loadedFor !== owner) {
                await checkPremium()
                if (loadedFor !== owner) await refresh()
            }
            if (automated()) await resumed()
        },
        resumed,
        loggedOut() {
            turnAutoOff()
            followAccount()
        },
        setAuto: (auto: boolean) => saveAutomation({ auto }),
        setAutoClaim: (autoClaim: boolean) => saveAutomation({ autoClaim }),
        async start(questId: string) {
            await start(questId)
            if (automated()) void autoTick()
        },
        claim,
        cancel: () => abort?.abort(),
        checkPremium,
        autoTick,
        dispose() {
            disposed = true
            if (timer) clearInterval(timer)
            abort?.abort()
            lifetime.abort()
            listeners.clear()
        },
    }
}

export type Controller = ReturnType<typeof createController>
