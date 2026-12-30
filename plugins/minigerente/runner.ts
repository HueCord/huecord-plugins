import { matchesFilter, searchQuery, snowflakeAt, snowflakeMs } from './filters'
import type { MessageFilter, SearchTarget } from './filters'

export interface Reply {
    status: number
    body: any
    headers?: Record<string, string>
}

export interface RequestOptions {
    query?: Record<string, string>
    body?: unknown
    context?: Record<string, string>
}

export interface RestApi {
    get(path: string, query?: Record<string, string>): Promise<Reply>
    del(path: string, options?: RequestOptions): Promise<Reply>
}

export interface Env {
    sleep(ms: number): Promise<void>
    random(): number
}

export type JobKind = 'dms' | 'msgs' | 'guilds' | 'friends'

export type JobEnd =
    | null
    | 'stopped'
    | 'rate_limit'
    | 'error'
    | 'auth'
    | 'nosearch'
    | 'unreadable'

export type Pace = readonly [base: number, range: number]

export const Paces = {
    closeDm: [900, 600],
    leaveGuild: [1500, 800],
    relationship: [1200, 700],
    deleteMessage: [1100, 600],
    search: [1500, 700],
} as const satisfies Record<string, Pace>

const MaxRateRetries = 5
const MaxRateWaitMs = 10 * 60 * 1000
const MaxConsecutiveFailures = 10
const SearchIndexRetries = 12
const SearchEmptyRetries = 2
const SearchRetryMs = 5000
const SearchGapMaxMs = 20_000
const SearchIndexWaitMaxMs = 30_000
const SearchTransientRetries = 3
const HistoryPage = 100

const UndeletableTypes = new Set([
    1, 2, 3, 4, 5, 21, 24, 33, 34, 35, 56, 57, 64,
])
const UndeletableCodes = new Set([10008, 50021, 50013, 50001, 50083, 160005])
const ForbiddenCodes = new Set([50001, 50013])

export function createJob(kind: JobKind) {
    return {
        kind,
        total: null as number | null,
        done: 0,
        ok: 0,
        skipped: 0,
        failed: 0,
        filtered: 0,
        scanned: 0,
        consecutiveFailures: 0,
        stopped: false,
        waitingMs: 0,
        searchGap: Paces.search[0] as number,
        forbidden: new Set<string>(),
        changed: () => {},
    }
}

export type Job = ReturnType<typeof createJob>

const headerOf = (reply: Reply, name: string) =>
    Object.entries(reply.headers ?? {}).find(
        ([key]) => key.toLowerCase() === name,
    )?.[1]

const retryAfterMs = (reply: Reply, fallback = 1000) => {
    const seconds =
        Number(reply.body?.retry_after) ||
        Number(headerOf(reply, 'retry-after'))
    return seconds > 0 ? Math.ceil(seconds * 1000) + 500 : fallback
}

const pace = (env: Env, [base, range]: Pace) =>
    env.sleep(base + Math.floor(env.random() * range))

async function wait(job: Job, env: Env, ms: number) {
    job.waitingMs = ms
    job.changed()
    let left = ms
    while (left > 0 && !job.stopped) {
        const step = Math.min(1000, left)
        await env.sleep(step)
        left -= step
    }
    job.waitingMs = 0
    job.changed()
}

async function request(
    job: Job,
    env: Env,
    call: () => Promise<Reply>,
    onRateLimit?: (ms: number) => void,
): Promise<{ reply: Reply } | { abort: Exclude<JobEnd, null> }> {
    for (let attempt = 0; ; attempt++) {
        if (job.stopped) return { abort: 'stopped' }
        const reply = await call()
        if (reply.status === 401) return { abort: 'auth' }
        if (reply.status !== 429) return { reply }
        const ms = retryAfterMs(reply)
        onRateLimit?.(ms)
        if (attempt >= MaxRateRetries || ms > MaxRateWaitMs)
            return { abort: 'rate_limit' }
        await wait(job, env, ms)
    }
}

function failure(job: Job) {
    job.failed++
    return ++job.consecutiveFailures >= MaxConsecutiveFailures
}

export async function runEach<T>(
    job: Job,
    items: T[],
    call: (item: T) => Promise<Reply>,
    delay: Pace,
    env: Env,
): Promise<JobEnd> {
    job.total = items.length
    job.changed()
    for (const item of items) {
        const result = await request(job, env, () => call(item))
        if ('abort' in result) return result.abort
        job.done++
        const { status } = result.reply
        if (status === 200 || status === 204 || status === 404) {
            job.ok++
            job.consecutiveFailures = 0
        } else if (failure(job)) return 'error'
        job.changed()
        if (job.done < items.length) await pace(env, delay)
    }
    return null
}

export interface DeleteOptions {
    userId: string
    target: SearchTarget
    filter: MessageFilter
}

async function deleteOwn(
    job: Job,
    api: RestApi,
    env: Env,
    message: any,
    fallbackChannel: string | null,
): Promise<JobEnd> {
    const channelId = message.channel_id ?? fallbackChannel
    if (job.forbidden.has(channelId)) {
        job.skipped++
        return null
    }
    const result = await request(job, env, () =>
        api.del(`/channels/${channelId}/messages/${message.id}`),
    )
    if ('abort' in result) return result.abort
    const { status, body } = result.reply
    job.done++
    if (status === 200 || status === 204) {
        job.ok++
        job.consecutiveFailures = 0
    } else if (status === 404 || UndeletableCodes.has(body?.code)) {
        job.skipped++
        if (status === 403 && ForbiddenCodes.has(body?.code))
            job.forbidden.add(channelId)
    } else if (failure(job)) return 'error'
    job.changed()
    await pace(env, Paces.deleteMessage)
    return null
}

const reachedLimit = (job: Job, filter: MessageFilter) =>
    filter.limit !== null && job.ok >= filter.limit

function searchPace(job: Job, env: Env) {
    return env.sleep(job.searchGap + Math.floor(env.random() * Paces.search[1]))
}

async function deleteBySearch(
    job: Job,
    api: RestApi,
    env: Env,
    { userId, target, filter }: DeleteOptions,
): Promise<{ end: JobEnd } | { unsupported: true }> {
    const path = target.guildId
        ? `/guilds/${target.guildId}/messages/search`
        : `/channels/${target.channelId}/messages/search`
    const local: MessageFilter = {
        ...filter,
        content: '',
        has: filter.has.length > 1 ? filter.has : [],
    }
    const inScope = (message: any) =>
        !target.channelId ||
        !message.channel_id ||
        message.channel_id === target.channelId
    const seen = new Set<string>()
    let transient = 0
    let cursor: string | null = null
    let indexWaits = 0
    let emptyPages = 0
    let pass = 1
    let deletedInPass = 0

    for (;;) {
        const result = await request(
            job,
            env,
            () => api.get(path, searchQuery(userId, target, filter, cursor)),
            ms => {
                job.searchGap = Math.min(
                    SearchGapMaxMs,
                    Math.max(Math.round(job.searchGap * 1.5), ms + 500),
                )
            },
        )
        if ('abort' in result) return { end: result.abort }
        const { status, body } = result.reply
        if (status === 202) {
            if (++indexWaits > SearchIndexRetries) return { unsupported: true }
            await wait(
                job,
                env,
                Math.min(
                    SearchIndexWaitMaxMs,
                    retryAfterMs(result.reply, SearchRetryMs),
                ),
            )
            continue
        }
        if (status === 0 || status >= 500) {
            if (++transient > SearchTransientRetries) return { end: 'error' }
            await wait(job, env, SearchRetryMs)
            continue
        }
        transient = 0
        if (status !== 200 || !Array.isArray(body?.messages))
            return { unsupported: true }
        job.searchGap = Math.max(
            Paces.search[0],
            Math.round(job.searchGap * 0.9),
        )

        const total = Number(body.total_results) || 0
        if (job.total === null) {
            job.total = filter.limit ? Math.min(filter.limit, total) : total
            job.changed()
        }

        const page: any[] = body.messages
            .map((group: any) =>
                Array.isArray(group)
                    ? (group.find(m => m?.hit) ?? group[0])
                    : group,
            )
            .filter((message: any) => message?.id)
        const lowest = page.reduce<string | null>(
            (min, message) =>
                min === null || BigInt(message.id) < BigInt(min)
                    ? message.id
                    : min,
            null,
        )

        if (
            lowest === null ||
            (cursor !== null && BigInt(lowest) >= BigInt(cursor))
        ) {
            if (body.doing_deep_historical_index === true) {
                if (++indexWaits > SearchIndexRetries)
                    return { unsupported: true }
                await wait(job, env, SearchRetryMs)
                continue
            }
            if (total > 0 && ++emptyPages <= SearchEmptyRetries) {
                await wait(job, env, SearchRetryMs)
                continue
            }
            if (pass >= 2 || !deletedInPass) return { end: null }
            pass++
            deletedInPass = 0
            cursor = null
            emptyPages = 0
            await searchPace(job, env)
            continue
        }
        indexWaits = 0
        emptyPages = 0

        for (const message of page) {
            if (seen.has(message.id)) continue
            seen.add(message.id)
            job.scanned++
            if (message.author?.id !== userId) continue
            if (UndeletableTypes.has(message.type)) {
                job.skipped++
                continue
            }
            if (!inScope(message) || !matchesFilter(message, local)) {
                job.filtered++
                continue
            }
            const before = job.ok
            const end = await deleteOwn(
                job,
                api,
                env,
                message,
                target.channelId,
            )
            if (end) return { end }
            if (job.ok > before) deletedInPass++
            if (reachedLimit(job, filter)) return { end: null }
        }
        cursor = lowest
        job.changed()
        await searchPace(job, env)
    }
}

async function deleteByHistory(
    job: Job,
    api: RestApi,
    env: Env,
    { userId, target, filter }: DeleteOptions,
): Promise<JobEnd> {
    let before = filter.before !== null ? snowflakeAt(filter.before + 1) : null
    let transient = 0
    for (;;) {
        const result = await request(job, env, () =>
            api.get(`/channels/${target.channelId}/messages`, {
                limit: String(HistoryPage),
                ...(before ? { before } : {}),
            }),
        )
        if ('abort' in result) return result.abort
        const { status, body } = result.reply
        if (status === 0 || status >= 500) {
            if (++transient > SearchTransientRetries) return 'error'
            await wait(job, env, SearchRetryMs)
            continue
        }
        transient = 0
        if (status !== 200 || !Array.isArray(body))
            return job.scanned ? 'error' : 'unreadable'
        if (!body.length) return null

        const oldest = body.reduce<string>(
            (min, message) =>
                BigInt(message.id) < BigInt(min) ? message.id : min,
            body[0].id,
        )
        for (const message of body) {
            job.scanned++
            if (filter.after !== null && snowflakeMs(message.id) < filter.after)
                continue
            if (message.author?.id !== userId) continue
            if (!matchesFilter(message, filter)) {
                job.filtered++
                continue
            }
            if (UndeletableTypes.has(message.type)) {
                job.skipped++
                continue
            }
            const end = await deleteOwn(
                job,
                api,
                env,
                message,
                target.channelId,
            )
            if (end) return end
            if (reachedLimit(job, filter)) return null
        }
        if (
            body.length < HistoryPage ||
            (filter.after !== null && snowflakeMs(oldest) < filter.after) ||
            (before !== null && BigInt(oldest) >= BigInt(before))
        )
            return null
        before = oldest
        job.changed()
        await pace(env, Paces.search)
    }
}

export async function deleteMessages(
    job: Job,
    api: RestApi,
    options: DeleteOptions,
    env: Env,
): Promise<JobEnd> {
    const result = await deleteBySearch(job, api, env, options)
    if (!('unsupported' in result)) return result.end
    if (!options.target.channelId) return 'nosearch'
    job.total = null
    job.changed()
    return deleteByHistory(job, api, env, options)
}
