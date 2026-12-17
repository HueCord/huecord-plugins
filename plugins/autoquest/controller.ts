import { FailureCooldownMs, pickNext } from './auto'
import { isPremiumCacheValid } from './premium'
import { parseQuests } from './quests'
import { runQuest } from './runner'
import type { PremiumCache } from './premium'
import type { Quest, QuestOrder } from './quests'
import type { QuestApi, RunResult } from './runner'

export interface Settings {
    auto: boolean
    order: QuestOrder
    premiumCache?: PremiumCache
}

export const DefaultSettings: Settings = { auto: false, order: 'orbs' }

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
    loading: boolean
    error: string | null
    running: RunningQuest | null
    lastResult: QuestResult | null
    premium: boolean
}

interface Options {
    api: QuestApi
    settings(): Settings
    saveSettings(change: Partial<Settings>): void
    isPremium(userId: string): Promise<boolean>
    userId(): string | undefined
    notify(text: string, ok: boolean): void
    reportError(message: string): void
}

const AutoTickMs = 60_000
const AutoRefreshMs = 10 * 60 * 1000
const PremiumRecheckMs = 30 * 60 * 1000

const sleep = (ms: number, signal: AbortSignal) =>
    new Promise<void>(resolve => {
        const timer = setTimeout(resolve, ms)
        signal.addEventListener(
            'abort',
            () => {
                clearTimeout(timer)
                resolve()
            },
            { once: true },
        )
    })

export function createController(options: Options) {
    const listeners = new Set<() => void>()
    const cooling = new Map<string, number>()
    let state: State = {
        quests: [],
        loading: false,
        error: null,
        running: null,
        lastResult: null,
        premium: false,
    }
    let abort: AbortController | null = null
    let lastRefresh = 0
    let lastPremiumCheck = 0
    let disposed = false

    const set = (change: Partial<State>) => {
        state = { ...state, ...change }
        for (const listener of listeners) listener()
    }

    async function refresh() {
        if (state.loading) return
        set({ loading: true, error: null })
        try {
            const reply = await options.api.fetchQuests()
            if (reply.status !== 200)
                throw new Error(
                    `O Discord respondeu HTTP ${reply.status} ao listar as missões`,
                )
            const quests = parseQuests(reply.body, Date.now())
            lastRefresh = Date.now()
            set({ quests, loading: false })
        } catch (error: any) {
            set({ loading: false, error: error?.message ?? String(error) })
        }
    }

    async function start(questId: string) {
        if (state.running) return
        const quest = state.quests.find(q => q.id === questId)
        if (!quest) return

        abort = new AbortController()
        set({ running: { quest, progress: quest.progress }, lastResult: null })

        let result: RunResult
        try {
            result = await runQuest(quest, {
                api: options.api,
                now: Date.now,
                random: Math.random,
                sleep,
                signal: abort.signal,
                onProgress: progress => set({ running: { quest, progress } }),
            })
        } catch (error: any) {
            result = {
                completed: false,
                progress: 0,
                reason: `Erro inesperado: ${error?.message ?? error}`,
            }
            options.reportError(
                `Falha ao fazer a missão ${quest.name}: ${error?.stack ?? error}`,
            )
        }

        abort = null
        if (!result.completed)
            cooling.set(quest.id, Date.now() + FailureCooldownMs)
        set({
            running: null,
            lastResult: {
                name: quest.name,
                completed: result.completed,
                reason: result.reason,
            },
            quests: result.completed
                ? state.quests.filter(q => q.id !== quest.id)
                : state.quests,
        })
        options.notify(
            result.completed
                ? `Missão concluída: ${quest.name}`
                : `Missão não concluída: ${quest.name}`,
            result.completed,
        )
    }

    async function checkPremium(force = false) {
        const userId = options.userId()
        if (!userId) return
        const cache = options.settings().premiumCache
        if (
            !force &&
            isPremiumCacheValid(cache, userId, Date.now()) &&
            Date.now() - lastPremiumCheck < PremiumRecheckMs
        ) {
            set({ premium: cache!.premium })
            return
        }
        lastPremiumCheck = Date.now()
        try {
            const premium = await options.isPremium(userId)
            options.saveSettings({
                premiumCache: { userId, premium, checkedAt: Date.now() },
            })
            set({ premium })
        } catch {
            set({
                premium: isPremiumCacheValid(cache, userId, Date.now())
                    ? cache!.premium
                    : false,
            })
        }
    }

    async function autoTick() {
        if (disposed) return
        await checkPremium()
        const { auto, order } = options.settings()
        if (!auto || !state.premium || state.running) return
        if (Date.now() - lastRefresh >= AutoRefreshMs) await refresh()
        const next = pickNext(state.quests, order, cooling, Date.now())
        if (next) await start(next.id)
    }

    const timer = setInterval(() => void autoTick(), AutoTickMs)

    return {
        getState: () => state,
        subscribe(listener: () => void) {
            listeners.add(listener)
            return () => listeners.delete(listener)
        },
        refresh,
        start,
        cancel: () => abort?.abort(),
        checkPremium,
        autoTick,
        dispose() {
            disposed = true
            clearInterval(timer)
            abort?.abort()
            listeners.clear()
        },
    }
}

export type Controller = ReturnType<typeof createController>
