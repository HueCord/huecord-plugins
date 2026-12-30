import {
    asTextChannel,
    buildPlan,
    ChannelKind,
    createdAt,
    resolveOverwrites,
    resolveTags,
    TargetMaxAgeMs,
} from './plan'
import type { ServerPlan } from './plan'

const WriteGapMs = 1000
const WriteJitterMs = 600
const MaxRateWaitMs = 2 * 60 * 1000
const MaxRateRetries = 3
const MaxOfflineRetries = 3
const OfflineWaitMs = 5000
const WaitStepMs = 1000

export interface Reply {
    status: number
    body: any
    headers?: Record<string, string>
}

export type Method = 'get' | 'post' | 'patch' | 'del'

export type Phase =
    | 'reading'
    | 'cleaning'
    | 'roles'
    | 'emojis'
    | 'channels'
    | 'sounds'
    | 'settings'

export interface Progress {
    phase: Phase
    done: number
    total: number
    waitingMs?: number
}

export type FailureReason =
    | 'auth'
    | 'rate_limit'
    | 'offline'
    | 'source_unavailable'
    | 'target_unavailable'
    | 'target_not_owner'
    | 'target_too_old'
    | 'same_server'
    | 'stopped'

export interface Options {
    roles: boolean
    channels: boolean
    emojis: boolean
    sounds: boolean
    identity: boolean
}

export const DefaultOptions: Options = {
    roles: true,
    channels: true,
    emojis: true,
    sounds: true,
    identity: true,
}

export interface Count {
    created: number
    failed: number
}

export interface Result {
    name: string
    roles: Count
    channels: Count
    emojis: Count
    sounds: Count
    icon: boolean
    settings: boolean
    skipped: ServerPlan['skipped']
}

export interface Deps {
    request(method: Method, path: string, body?: unknown): Promise<Reply>
    fetchImage(url: string): Promise<string | null>
    sleep(ms: number): Promise<void>
    random(): number
    now(): number
    isStopped(): boolean
    onProgress(progress: Progress): void
}

export interface Request {
    sourceId: string
    targetId: string
    userId: string
    options: Options
}

export class InspireError extends Error {
    constructor(readonly reason: FailureReason) {
        super(reason)
    }
}

const isOk = ({ status }: Reply) => status >= 200 && status < 300

function retryAfterMs({ body, headers }: Reply) {
    const header = Object.entries(headers ?? {}).find(
        ([name]) => name.toLowerCase() === 'retry-after',
    )?.[1]
    const seconds = Number(body?.retry_after) || Number(header) || 1
    return Math.ceil(seconds * 1000) + 500
}

function createClient(deps: Deps) {
    let progress: Progress = { phase: 'reading', done: 0, total: 0 }

    const report = (next: Progress) => {
        progress = next
        deps.onProgress(next)
    }

    const ensureRunning = () => {
        if (deps.isStopped()) throw new InspireError('stopped')
    }

    async function pause(ms: number) {
        for (let left = ms; left > 0; left -= WaitStepMs) {
            ensureRunning()
            await deps.sleep(Math.min(WaitStepMs, left))
        }
    }

    async function call(method: Method, path: string, body?: unknown) {
        let offline = 0
        for (let attempt = 0; ; attempt++) {
            ensureRunning()
            const reply = await deps.request(method, path, body)
            if (reply.status === 401) throw new InspireError('auth')
            if (reply.status === 0) {
                if (++offline > MaxOfflineRetries)
                    throw new InspireError('offline')
                attempt--
                await pause(OfflineWaitMs)
                continue
            }
            if (reply.status !== 429) {
                if (method !== 'get')
                    await pause(
                        WriteGapMs + Math.floor(deps.random() * WriteJitterMs),
                    )
                return reply
            }

            const wait = retryAfterMs(reply)
            if (attempt >= MaxRateRetries || wait > MaxRateWaitMs)
                throw new InspireError('rate_limit')
            deps.onProgress({ ...progress, waitingMs: wait })
            await pause(wait)
            deps.onProgress(progress)
        }
    }

    async function each<T>(
        phase: Phase,
        items: readonly T[],
        work: (item: T) => Promise<unknown>,
    ) {
        for (const [index, item] of items.entries()) {
            report({ phase, done: index, total: items.length })
            await work(item)
        }
        if (items.length)
            report({ phase, done: items.length, total: items.length })
    }

    return { call, each, report, ensureRunning }
}

type Client = ReturnType<typeof createClient>

async function readList({ call }: Client, path: string, key?: string) {
    const reply = await call('get', path)
    const list = key ? reply.body?.[key] : reply.body
    return isOk(reply) && Array.isArray(list) ? (list as any[]) : null
}

async function readPlan(client: Client, sourceId: string, options: Options) {
    const reply = await client.call('get', `/guilds/${sourceId}`)
    if (!isOk(reply) || !reply.body?.id)
        throw new InspireError('source_unavailable')

    const roles = Array.isArray(reply.body.roles)
        ? reply.body.roles
        : await readList(client, `/guilds/${sourceId}/roles`)
    const channels = await readList(client, `/guilds/${sourceId}/channels`)
    if (!roles || !channels) throw new InspireError('source_unavailable')

    const emojis = options.emojis
        ? Array.isArray(reply.body.emojis)
            ? reply.body.emojis
            : await readList(client, `/guilds/${sourceId}/emojis`)
        : null
    const sounds = options.sounds
        ? await readList(
              client,
              `/guilds/${sourceId}/soundboard-sounds`,
              'items',
          )
        : null

    return buildPlan({
        guild: { ...reply.body, roles },
        channels,
        emojis: emojis ?? [],
        sounds: sounds ?? [],
    })
}

async function checkTarget(
    { call }: Client,
    { targetId, userId }: Request,
    now: number,
) {
    const reply = await call('get', `/guilds/${targetId}`)
    if (!isOk(reply) || !reply.body?.id)
        throw new InspireError('target_unavailable')
    if (reply.body.owner_id !== userId)
        throw new InspireError('target_not_owner')
    if (now - createdAt(targetId) > TargetMaxAgeMs)
        throw new InspireError('target_too_old')
}

async function cleanTarget(
    client: Client,
    targetId: string,
    { channels: withChannels, roles: withRoles }: Options,
) {
    const channels = withChannels
        ? await readList(client, `/guilds/${targetId}/channels`)
        : null
    const roles = withRoles
        ? await readList(client, `/guilds/${targetId}/roles`)
        : null
    const paths = [
        ...(channels ?? []).map(({ id }) => `/channels/${id}`),
        ...(roles ?? [])
            .filter(({ id, managed }) => id !== targetId && !managed)
            .map(({ id }) => `/guilds/${targetId}/roles/${id}`),
    ]
    await client.each('cleaning', paths, path => client.call('del', path))
}

function tally(count: Count, reply: Reply): string | null {
    const id = reply.body?.id ?? reply.body?.sound_id
    if (isOk(reply) && id) {
        count.created++
        return id
    }
    count.failed++
    return null
}

async function createRoles(
    client: Client,
    targetId: string,
    plan: ServerPlan,
    count: Count,
) {
    const roles = new Map([[plan.sourceId, targetId]])
    const created: string[] = []

    await client.each('roles', plan.roles, async role => {
        const id = tally(
            count,
            await client.call('post', `/guilds/${targetId}/roles`, role.body),
        )
        if (!id) return
        roles.set(role.sourceId, id)
        created.push(id)
    })

    if (created.length > 1)
        await client.call(
            'patch',
            `/guilds/${targetId}/roles`,
            created.map((id, index) => ({
                id,
                position: created.length - index,
            })),
        )
    if (plan.everyonePermissions)
        await client.call('patch', `/guilds/${targetId}/roles/${targetId}`, {
            permissions: plan.everyonePermissions,
        })
    return roles
}

async function optional(work: () => Promise<void>) {
    try {
        await work()
    } catch (error) {
        if (!(error instanceof InspireError) || error.reason !== 'rate_limit')
            throw error
    }
}

async function createEmojis(
    client: Client,
    deps: Deps,
    targetId: string,
    plan: ServerPlan,
    count: Count,
) {
    const copies = new Map<string, string>()
    if (!plan.emojis.length) return copies

    const existing = new Map(
        ((await readList(client, `/guilds/${targetId}/emojis`)) ?? []).map(
            emoji => [emoji.name as string, emoji.id as string],
        ),
    )
    await optional(() =>
        client.each('emojis', plan.emojis, async emoji => {
            const known = existing.get(emoji.name)
            if (known) {
                copies.set(emoji.sourceId, known)
                return
            }
            const image = await deps.fetchImage(emoji.url)
            if (!image) {
                count.failed++
                return
            }
            const id = tally(
                count,
                await client.call('post', `/guilds/${targetId}/emojis`, {
                    name: emoji.name,
                    image,
                }),
            )
            if (id) copies.set(emoji.sourceId, id)
        }),
    )
    return copies
}

async function createChannels(
    client: Client,
    targetId: string,
    plan: ServerPlan,
    roles: ReadonlyMap<string, string>,
    emojis: ReadonlyMap<string, string>,
    count: Count,
) {
    const channels = new Map<string, string>()

    await client.each(
        'channels',
        [...plan.categories, ...plan.channels],
        async channel => {
            const parentId = channels.get(channel.parentSourceId ?? '')
            const create = (body: object) =>
                client.call('post', `/guilds/${targetId}/channels`, {
                    ...body,
                    permission_overwrites: resolveOverwrites(
                        channel.overwrites,
                        roles,
                    ),
                    ...(parentId ? { parent_id: parentId } : {}),
                })

            let reply = await create({
                ...channel.body,
                ...(channel.tags.length
                    ? { available_tags: resolveTags(channel.tags, emojis) }
                    : {}),
            })
            if (!isOk(reply) && channel.body.type === ChannelKind.Forum)
                reply = await create(asTextChannel(channel.body))
            const id = tally(count, reply)
            if (id) channels.set(channel.sourceId, id)
        },
    )
    return channels
}

const createSounds = (
    client: Client,
    deps: Deps,
    targetId: string,
    plan: ServerPlan,
    count: Count,
) =>
    optional(() =>
        client.each('sounds', plan.sounds, async sound => {
            const data = await deps.fetchImage(sound.url)
            if (!data) {
                count.failed++
                return
            }
            tally(
                count,
                await client.call(
                    'post',
                    `/guilds/${targetId}/soundboard-sounds`,
                    {
                        name: sound.name,
                        sound: data,
                        volume: sound.volume,
                        ...(sound.emojiName
                            ? { emoji_name: sound.emojiName }
                            : {}),
                    },
                ),
            )
        }),
    )

async function applyIdentity(
    client: Client,
    deps: Deps,
    targetId: string,
    plan: ServerPlan,
) {
    const path = `/guilds/${targetId}`
    const icon = plan.iconUrl ? await deps.fetchImage(plan.iconUrl) : null
    if (icon) {
        const reply = await client.call('patch', path, {
            name: plan.name,
            icon,
        })
        if (isOk(reply)) return true
    }
    await client.call('patch', path, { name: plan.name })
    return false
}

async function applySettings(
    { call }: Client,
    targetId: string,
    plan: ServerPlan,
    channels: ReadonlyMap<string, string>,
) {
    const afk = channels.get(plan.afkChannelSourceId ?? '')
    const system = channels.get(plan.systemChannelSourceId ?? '')
    const reply = await call('patch', `/guilds/${targetId}`, {
        ...plan.settings,
        ...(afk ? { afk_channel_id: afk } : {}),
        ...(system ? { system_channel_id: system } : {}),
    })
    if (plan.description)
        await call('patch', `/guilds/${targetId}`, {
            description: plan.description,
        })
    return isOk(reply)
}

const emptyCount = (): Count => ({ created: 0, failed: 0 })

export async function inspireServer(
    request: Request,
    deps: Deps,
): Promise<Result> {
    const { sourceId, targetId, options } = request
    if (sourceId === targetId) throw new InspireError('same_server')

    const client = createClient(deps)
    client.report({ phase: 'reading', done: 0, total: 0 })
    const plan = await readPlan(client, sourceId, options)
    await checkTarget(client, request, deps.now())

    const result: Result = {
        name: plan.name,
        roles: emptyCount(),
        channels: emptyCount(),
        emojis: emptyCount(),
        sounds: emptyCount(),
        icon: false,
        settings: false,
        skipped: plan.skipped,
    }

    if (options.identity)
        result.icon = await applyIdentity(client, deps, targetId, plan)
    await cleanTarget(client, targetId, options)

    const roles = options.roles
        ? await createRoles(client, targetId, plan, result.roles)
        : new Map([[plan.sourceId, targetId]])
    const emojis = await createEmojis(
        client,
        deps,
        targetId,
        plan,
        result.emojis,
    )
    const channels = options.channels
        ? await createChannels(
              client,
              targetId,
              plan,
              roles,
              emojis,
              result.channels,
          )
        : new Map<string, string>()
    await createSounds(client, deps, targetId, plan, result.sounds)

    client.report({ phase: 'settings', done: 0, total: 1 })
    result.settings = await applySettings(client, targetId, plan, channels)
    client.report({ phase: 'settings', done: 1, total: 1 })
    return result
}
