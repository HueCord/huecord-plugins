import { readProfile } from './badges'
import { createEventBuilder, createLaunch } from './events'
import { pickGames } from './games'
import {
    amountForNow,
    HourMs,
    missingFor,
    nextSlotAt,
    recentLedger,
    splitHours,
    VarietyMs,
} from './plan'
import type { House, Profile } from './badges'
import type { DiscordApi, Reply } from './discord'
import type { GameSession } from './events'
import type { Game } from './games'
import type { Amount, LedgerEntry } from './plan'

export interface Queue extends Amount {
    paused: boolean
    nextRunAt: number | null
    note: string | null
}

export interface Account {
    used: string[]
    ledger: LedgerEntry[]
    queue: Queue | null
}

export interface Settings {
    accounts: Record<string, Account>
}

export interface Running {
    done: number
    total: number
}

export interface State {
    profile: Profile | null
    loading: boolean
    error: string | null
    queue: Queue | null
    running: Running | null
    joining: House | null
}

export interface Deps {
    api: DiscordApi
    catalog(): Promise<Game[]>
    settings(): Settings
    save(settings: Settings): void
    userId(): string | undefined
    uuid(): string
    now(): number
    sleep(ms: number): Promise<void>
    later(run: () => void, ms: number): () => void
    notify(text: string, variant?: 'success' | 'critical'): void
}

interface Planned extends GameSession {
    kind: keyof Amount
}

export const DefaultSettings: Settings = { accounts: {} }

const EmptyAccount: Account = { used: [], ledger: [], queue: null }
const BatchSize = 50
const BatchPauseMs = 1000
const MaxRateLimits = 8
const MaxErrors = 3
const RetryLaterMs = 30 * 60_000
const MaxTimerMs = 12 * HourMs

const clamp = (value: number, min: number, max: number) =>
    Math.min(max, Math.max(min, value))

const errorText = (error: unknown) =>
    error instanceof Error ? error.message : String(error)

export function createController(deps: Deps) {
    const { api, now } = deps
    const listeners = new Set<() => void>()
    let state: State = {
        profile: null,
        loading: false,
        error: null,
        queue: null,
        running: null,
        joining: null,
    }
    let run: { stopped: boolean } | null = null
    let cancelTimer = () => {}
    let disposed = false

    const update = (change: Partial<State>) => {
        state = { ...state, ...change }
        for (const listener of listeners) listener()
    }

    const accountOf = (id: string): Account => ({
        ...EmptyAccount,
        ...deps.settings().accounts?.[id],
    })

    const saveAccount = (id: string, change: Partial<Account>) => {
        const account = { ...accountOf(id), ...change }
        deps.save({
            accounts: { ...deps.settings().accounts, [id]: account },
        })
        if (deps.userId() === id) update({ queue: account.queue })
        return account
    }

    const setQueue = (id: string, change: Partial<Queue>) => {
        const { queue } = accountOf(id)
        if (queue) saveAccount(id, { queue: { ...queue, ...change } })
    }

    const schedule = (at: number) => {
        cancelTimer()
        if (disposed) return
        cancelTimer = deps.later(resume, clamp(at - now(), 0, MaxTimerMs))
    }

    const retryLater = (id: string, note: string) => {
        const nextRunAt = now() + RetryLaterMs
        setQueue(id, { nextRunAt, note })
        schedule(nextRunAt)
    }

    function planBatch(
        catalog: Game[],
        account: Account,
        amount: Amount,
    ): Planned[] {
        const used = new Set(account.used)
        const variety = pickGames(catalog, used, amount.games, false)
        for (const game of variety) used.add(game.id)
        const lengths = splitHours(amount.hours)
        const timed = pickGames(catalog, used, lengths.length, true)
        return [
            ...variety.map(game => ({
                game,
                ms: VarietyMs,
                kind: 'games' as const,
            })),
            ...timed.map((game, index) => ({
                game,
                ms: lengths[index]! * HourMs,
                kind: 'hours' as const,
            })),
        ]
    }

    function recordSent(id: string, sent: Planned[]) {
        const account = accountOf(id)
        const used = new Set(account.used)
        const fresh = sent.filter(({ game }) => !used.has(game.id)).length
        for (const { game } of sent) used.add(game.id)
        const { queue } = account
        const timed = sent.filter(session => session.kind === 'hours')
        const hours = timed.reduce((total, { ms }) => total + ms / HourMs, 0)
        const left = queue && {
            ...queue,
            games: Math.max(0, queue.games - (sent.length - timed.length)),
            hours: Math.max(0, queue.hours - hours),
        }
        saveAccount(id, {
            used: [...used],
            ledger: [
                ...recentLedger(account.ledger, now()),
                {
                    at: now(),
                    games: fresh,
                    hours: sent.reduce(
                        (total, { ms }) => total + ms / HourMs,
                        0,
                    ),
                },
            ],
            queue: left && (left.games || left.hours) ? left : null,
        })
    }

    async function sendAll(
        id: string,
        current: { stopped: boolean },
        plan: Planned[],
        analyticsToken: string,
    ): Promise<boolean> {
        const launch = createLaunch(deps.uuid)
        const build = createEventBuilder(launch, deps.uuid)
        const active = () => !current.stopped && deps.userId() === id
        let rateLimits = 0
        let errors = 0

        for (let done = 0; done < plan.length; ) {
            if (!active()) return false
            const batch = plan.slice(done, done + BatchSize)
            const at = now()
            const reply: Reply = await api.science(
                launch,
                analyticsToken,
                batch.flatMap(session => build(session, at)),
            )

            if (reply.status === 204 || reply.status === 200) {
                rateLimits = 0
                errors = 0
                done += batch.length
                recordSent(id, batch)
                update({ running: { done, total: plan.length } })
            } else if (reply.status === 401 || reply.status === 403) {
                setQueue(id, {
                    paused: true,
                    note: 'O Discord recusou o envio. Parei por segurança.',
                })
                return false
            } else if (reply.status === 429) {
                if (++rateLimits > MaxRateLimits) {
                    retryLater(id, 'O Discord pediu para esperar.')
                    return false
                }
                await deps.sleep(
                    clamp(reply.retryAfterMs ?? 5000, 5000, 60_000),
                )
                continue
            } else if (++errors >= MaxErrors) {
                retryLater(
                    id,
                    reply.status
                        ? `O Discord respondeu com erro (HTTP ${reply.status}).`
                        : 'Sem conexão com o Discord.',
                )
                return false
            }
            await deps.sleep(BatchPauseMs)
        }
        return true
    }

    async function drain(id: string, current: { stopped: boolean }) {
        const account = accountOf(id)
        const { queue } = account
        if (!queue) return

        const amount = amountForNow(queue, account.ledger, now())
        if (!amount.games && !amount.hours) {
            const nextRunAt = nextSlotAt(queue, account.ledger, now())
            setQueue(id, { nextRunAt, note: null })
            schedule(nextRunAt)
            return
        }

        setQueue(id, { nextRunAt: null, note: null })
        update({ running: { done: 0, total: 0 } })
        const me = await api.me()
        const analyticsToken = me.body?.analytics_token
        if (me.status !== 200 || !analyticsToken)
            return retryLater(id, 'Não consegui ler sua conta no Discord.')

        const plan = planBatch(await deps.catalog(), account, amount)
        if (!plan.length) {
            saveAccount(id, { queue: null })
            return deps.notify('Não sobraram jogos novos para enviar.')
        }
        update({ running: { done: 0, total: plan.length } })
        if (!(await sendAll(id, current, plan, analyticsToken))) return

        const left = accountOf(id).queue
        if (!left)
            return deps.notify(
                'Badgeify concluído. O Discord leva de 1 a 3 dias para atualizar as badges.',
                'success',
            )
        const nextRunAt = nextSlotAt(left, accountOf(id).ledger, now())
        setQueue(id, { nextRunAt })
        schedule(nextRunAt)
    }

    function resume() {
        const id = deps.userId()
        if (!id || run || disposed) return
        const { queue } = accountOf(id)
        update({ queue })
        if (!queue || queue.paused) return
        if (queue.nextRunAt && queue.nextRunAt > now())
            return schedule(queue.nextRunAt)

        cancelTimer()
        const current = { stopped: false }
        run = current
        drain(id, current)
            .catch(error => retryLater(id, errorText(error)))
            .finally(() => {
                run = null
                update({ running: null })
                if (current.stopped) resume()
            })
    }

    const stopRun = () => {
        cancelTimer()
        if (run) run.stopped = true
    }

    return {
        getState: () => state,
        subscribe(listener: () => void) {
            listeners.add(listener)
            return () => {
                listeners.delete(listener)
            }
        },
        resume,
        async refresh() {
            const id = deps.userId()
            if (!id || state.loading) return
            update({ loading: true, error: null, queue: accountOf(id).queue })
            const [me, badges] = await Promise.all([api.me(), api.badges()])
            if (deps.userId() !== id) return update({ loading: false })
            if (me.status !== 200 || ![200, 404].includes(badges.status))
                return update({
                    loading: false,
                    error: 'Não consegui carregar suas badges. Tente de novo.',
                })
            update({
                loading: false,
                profile: readProfile(
                    me.body,
                    badges.status === 200 ? badges.body : null,
                ),
            })
        },
        missing(goal: Amount): Amount {
            const id = deps.userId()
            const current = state.profile ?? { games: 0, hours: 0 }
            return missingFor(
                goal,
                current,
                id ? accountOf(id).ledger : [],
                now(),
            )
        },
        start(amount: Amount) {
            const id = deps.userId()
            if (!id)
                return deps.notify(
                    'Não consegui identificar a sua conta.',
                    'critical',
                )
            if (run || accountOf(id).queue)
                return deps.notify('Já tem um envio em andamento.', 'critical')
            if (!amount.games && !amount.hours) return
            saveAccount(id, {
                queue: {
                    ...amount,
                    paused: false,
                    nextRunAt: null,
                    note: null,
                },
            })
            resume()
        },
        pause() {
            stopRun()
            const id = deps.userId()
            if (id) setQueue(id, { paused: true, note: null })
        },
        unpause() {
            const id = deps.userId()
            if (!id) return
            setQueue(id, { paused: false, nextRunAt: null, note: null })
            resume()
        },
        cancel() {
            stopRun()
            const id = deps.userId()
            if (id) saveAccount(id, { queue: null })
        },
        async joinHouse(house: House) {
            if (state.joining) return
            update({ joining: house })
            const { status } = await api.joinHouse(house)
            const joined = status === 200 || status === 204
            update({
                joining: null,
                profile:
                    joined && state.profile
                        ? { ...state.profile, house }
                        : state.profile,
            })
            deps.notify(
                joined
                    ? 'Casa do HypeSquad trocada.'
                    : status === 429
                      ? 'O Discord pediu para esperar um pouco antes de trocar de casa.'
                      : `Não consegui trocar de casa (HTTP ${status}).`,
                joined ? 'success' : 'critical',
            )
        },
        loggedOut() {
            stopRun()
            update({ profile: null, queue: null, error: null })
        },
        dispose() {
            disposed = true
            stopRun()
            listeners.clear()
        },
    }
}

export type Controller = ReturnType<typeof createController>
