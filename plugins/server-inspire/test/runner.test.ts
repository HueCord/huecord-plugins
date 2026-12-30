import { describe, expect, test } from 'bun:test'
import { searchGuilds, targetsOf } from '../guilds'
import { buildPlan, resolveOverwrites, resolveTags } from '../plan'
import { DefaultOptions, InspireError, inspireServer } from '../runner'
import { createSession } from '../session'
import { progressText, resultLines } from '../text'
import type { Method, Options, Reply } from '../runner'

const Epoch = 1_420_070_400_000
const Now = Epoch + 400 * 24 * 60 * 60 * 1000
const idAt = (ms: number, extra = 0) =>
    ((BigInt(ms - Epoch) << 22n) + BigInt(extra)).toString()

const Source = idAt(Now - 90 * 24 * 60 * 60 * 1000)
const Target = idAt(Now - 60 * 60 * 1000)
const User = '42'

const sourceGuild = {
    id: Source,
    name: 'Origem',
    icon: 'abc',
    description: 'Descrição',
    afk_channel_id: '203',
    system_channel_id: '202',
    verification_level: 2,
    roles: [
        { id: Source, name: '@everyone', permissions: '100', position: 0 },
        { id: '101', name: 'Mod', permissions: '8', position: 2, color: 5 },
        {
            id: '102',
            name: 'Bot',
            permissions: '8',
            position: 3,
            managed: true,
        },
        { id: '103', name: 'Membro', permissions: '1', position: 1 },
    ],
    emojis: [
        { id: '301', name: 'oi', animated: false },
        { id: '302', name: 'tchau', animated: true },
        { id: '303', name: 'deTwitch', managed: true },
    ],
}

const sourceChannels = [
    {
        id: '203',
        type: 2,
        name: 'voz',
        position: 0,
        parent_id: '201',
        bitrate: 384_000,
    },
    { id: '201', type: 4, name: 'Geral', position: 0 },
    {
        id: '202',
        type: 5,
        name: 'avisos',
        position: 5,
        parent_id: '201',
        permission_overwrites: [
            { id: '101', type: 0, allow: '1', deny: '0' },
            { id: '999', type: 1, allow: '1', deny: '0' },
        ],
    },
    {
        id: '204',
        type: 15,
        name: 'dúvidas',
        position: 6,
        flags: 16,
        available_tags: [{ name: 'Nova', emoji_id: '301' }],
    },
    { id: '205', type: 14, name: 'diretório', position: 7 },
]

interface Call {
    method: Method
    path: string
    body: any
}

function fakeDiscord(overrides: Record<string, () => Reply> = {}) {
    const calls: Call[] = []
    let next = 1000
    const routes: Record<string, () => unknown> = {
        [`get /guilds/${Source}`]: () => sourceGuild,
        [`get /guilds/${Source}/channels`]: () => sourceChannels,
        [`get /guilds/${Source}/soundboard-sounds`]: () => ({
            items: [{ sound_id: '401', name: 'buzina', volume: 0.5 }],
        }),
        [`get /guilds/${Target}`]: () => ({ id: Target, owner_id: User }),
        [`get /guilds/${Target}/channels`]: () => [{ id: '901' }],
        [`get /guilds/${Target}/roles`]: () => [{ id: Target }, { id: '902' }],
        [`get /guilds/${Target}/emojis`]: () => [],
    }
    return {
        calls,
        async request(method: Method, path: string, body?: any) {
            const key = `${method} ${path}`
            calls.push({ method, path, body })
            if (overrides[key]) return overrides[key]()
            if (routes[key]) return { status: 200, body: routes[key]() }
            if (method === 'get') return { status: 404, body: null }
            return {
                status: 200,
                body: { id: String(next++), name: body?.name },
            }
        },
    }
}

function run(
    discord: ReturnType<typeof fakeDiscord>,
    options: Partial<Options> = {},
    isStopped = () => false,
    targetId = Target,
) {
    return inspireServer(
        {
            sourceId: Source,
            targetId,
            userId: User,
            options: { ...DefaultOptions, ...options },
        },
        {
            request: discord.request,
            fetchImage: async url => `data:${url}`,
            sleep: async () => {},
            random: () => 0,
            now: () => Now,
            isStopped,
            onProgress: () => {},
        },
    )
}

const posts = (calls: Call[], suffix: string) =>
    calls.filter(
        ({ method, path }) => method === 'post' && path.endsWith(suffix),
    )

async function reasonOf(work: Promise<unknown>) {
    try {
        await work
    } catch (error) {
        return error instanceof InspireError ? error.reason : error
    }
    return null
}

describe('buildPlan', () => {
    const plan = buildPlan({
        guild: sourceGuild,
        channels: sourceChannels,
        emojis: sourceGuild.emojis,
        sounds: [],
    })

    test('keeps the role order and leaves bot roles out', () => {
        expect(plan.roles.map(role => role.body.name)).toEqual([
            'Mod',
            'Membro',
        ])
        expect(plan.skipped.roles).toBe(1)
        expect(plan.everyonePermissions).toBe('100')
    })

    test('turns channels into types that a new server accepts', () => {
        expect(plan.categories.map(({ body }) => body.name)).toEqual(['Geral'])
        expect(plan.channels.map(({ body }) => [body.name, body.type])).toEqual(
            [
                ['dúvidas', 15],
                ['avisos', 0],
                ['voz', 2],
            ],
        )
        expect(plan.channels[2]!.body.bitrate).toBe(96_000)
        expect(plan.skipped.channels).toBe(1)
    })

    test('leaves managed emojis out', () => {
        expect(plan.emojis.map(({ name }) => name)).toEqual(['oi', 'tchau'])
        expect(plan.emojis[1]!.url).toContain('.gif')
    })

    test('maps overwrites and tags to the copies', () => {
        expect(
            resolveOverwrites(
                sourceChannels[2]!.permission_overwrites!,
                new Map([['101', '7']]),
            ),
        ).toEqual([{ id: '7', type: 0, allow: '1', deny: '0' }])
        expect(
            resolveTags([{ name: 'a', emoji_id: '1' }], new Map([['1', '2']])),
        ).toEqual([{ name: 'a', moderated: false, emoji_id: '2' }])
        expect(resolveTags([{ name: 'a', emoji_id: '1' }], new Map())).toEqual([
            { name: 'a', moderated: false },
        ])
    })
})

describe('inspireServer', () => {
    test('copies everything into the new server', async () => {
        const discord = fakeDiscord()
        const result = await run(discord)

        expect(result.roles).toEqual({ created: 2, failed: 0 })
        expect(result.channels).toEqual({ created: 4, failed: 0 })
        expect(result.emojis).toEqual({ created: 2, failed: 0 })
        expect(result.sounds).toEqual({ created: 1, failed: 0 })
        expect(result.icon).toBe(true)
        expect(result.settings).toBe(true)

        const deleted = discord.calls
            .filter(({ method }) => method === 'del')
            .map(({ path }) => path)
        expect(deleted).toEqual([
            '/channels/901',
            `/guilds/${Target}/roles/902`,
        ])

        const channels = posts(discord.calls, '/channels')
        expect(channels[0]!.body.name).toBe('Geral')
        expect(channels[1]!.body.available_tags[0].emoji_id).toBeTruthy()
        expect(channels[2]!.body.parent_id).toBeTruthy()
        expect(channels[2]!.body.permission_overwrites).toHaveLength(1)
    })

    test('never writes to the source server', async () => {
        const discord = fakeDiscord()
        await run(discord)
        expect(
            discord.calls.filter(
                ({ method, path }) => method !== 'get' && path.includes(Source),
            ),
        ).toEqual([])
    })

    test('touches only what was chosen', async () => {
        const discord = fakeDiscord()
        await run(discord, {
            channels: false,
            emojis: false,
            sounds: false,
            identity: false,
        })
        expect(
            discord.calls.filter(({ path }) => path.startsWith('/channels/')),
        ).toEqual([])
        expect(posts(discord.calls, '/channels')).toEqual([])
        expect(posts(discord.calls, '/emojis')).toEqual([])
        expect(posts(discord.calls, '/roles')).toHaveLength(2)
    })

    test('refuses servers that are old, not owned or the same', async () => {
        const old = idAt(Now - 25 * 60 * 60 * 1000)
        const discord = fakeDiscord({
            [`get /guilds/${old}`]: () => ({
                status: 200,
                body: { id: old, owner_id: User },
            }),
        })
        expect(await reasonOf(run(discord, {}, undefined, old))).toBe(
            'target_too_old',
        )
        const notMine = fakeDiscord({
            [`get /guilds/${Target}`]: () => ({
                status: 200,
                body: { id: Target, owner_id: '1' },
            }),
        })
        expect(await reasonOf(run(notMine))).toBe('target_not_owner')
        expect(await reasonOf(run(fakeDiscord(), {}, undefined, Source))).toBe(
            'same_server',
        )
        for (const { calls } of [discord, notMine])
            expect(calls.every(({ method }) => method === 'get')).toBe(true)
    })

    test('an unreadable source changes nothing in the target', async () => {
        const discord = fakeDiscord({
            [`get /guilds/${Source}/channels`]: () => ({
                status: 403,
                body: null,
            }),
        })
        expect(await reasonOf(run(discord))).toBe('source_unavailable')
        expect(discord.calls.every(({ method }) => method === 'get')).toBe(true)
    })

    test('retries after a rate limit', async () => {
        let limited = true
        const discord = fakeDiscord()
        const result = await run({
            ...discord,
            request: async (method: Method, path: string, body?: any) => {
                if (
                    limited &&
                    path.endsWith('/channels') &&
                    method === 'post'
                ) {
                    limited = false
                    return { status: 429, body: { retry_after: 3 } } as any
                }
                return discord.request(method, path, body)
            },
        })
        expect(result.channels.created).toBe(4)
    })

    test('an emoji limit does not stop the channels', async () => {
        const result = await run(
            fakeDiscord({
                [`post /guilds/${Target}/emojis`]: () => ({
                    status: 429,
                    body: { retry_after: 3600 },
                }),
            }),
        )
        expect(result.emojis.created).toBe(0)
        expect(result.channels.created).toBe(4)
    })

    test('a refused forum becomes a text channel', async () => {
        const discord = fakeDiscord()
        const result = await run({
            ...discord,
            request: async (method: Method, path: string, body?: any) =>
                method === 'post' && body?.type === 15
                    ? ({ status: 400, body: { code: 50024 } } as any)
                    : discord.request(method, path, body),
        })
        expect(result.channels).toEqual({ created: 4, failed: 0 })
        const copy = posts(discord.calls, '/channels').find(
            ({ body }) => body.name === 'dúvidas',
        )
        expect(copy!.body.type).toBe(0)
        expect(copy!.body.available_tags).toBeUndefined()
    })

    test('survives a short network drop and gives up on a long one', async () => {
        const discord = fakeDiscord()
        let drops = 2
        const flaky = (limit: () => boolean) => ({
            ...discord,
            request: async (method: Method, path: string, body?: any) =>
                limit()
                    ? ({ status: 0, body: null } as any)
                    : discord.request(method, path, body),
        })
        expect((await run(flaky(() => drops-- > 0))).channels.created).toBe(4)
        expect(await reasonOf(run(flaky(() => true)))).toBe('offline')
    })

    test('stops when asked', async () => {
        let left = 6
        expect(await reasonOf(run(fakeDiscord(), {}, () => left-- <= 0))).toBe(
            'stopped',
        )
    })
})

describe('session', () => {
    const environment = (discord: ReturnType<typeof fakeDiscord>) => ({
        request: discord.request,
        fetchImage: async () => null,
        sleep: async () => {},
        random: () => 0,
        now: () => Now,
    })
    const request = {
        sourceId: Source,
        targetId: Target,
        userId: User,
        options: DefaultOptions,
    }

    test('ends with the result', async () => {
        const session = createSession(environment(fakeDiscord()), () => User)
        expect((await session.start(request)).status).toBe('done')
        session.dismiss()
        expect(session.get().status).toBe('idle')
    })

    test('stops when the account changes', async () => {
        const discord = fakeDiscord()
        const session = createSession(environment(discord), () => 'outra')
        expect(await session.start(request)).toEqual({
            status: 'failed',
            reason: 'stopped',
        })
        expect(discord.calls).toEqual([])
    })
})

describe('guilds', () => {
    const guilds = [
        { id: Source, name: 'Ação', owner: true },
        { id: Target, name: 'Novo', owner: true },
        { id: idAt(Now - 1000), name: 'De outro', owner: false },
    ]

    test('offers only new servers owned by the user', () =>
        expect(targetsOf(guilds, Now).map(({ name }) => name)).toEqual([
            'Novo',
        ]))

    test('search ignores accents and the chosen target', () => {
        expect(searchGuilds(guilds, 'acao', undefined)).toHaveLength(1)
        expect(searchGuilds(guilds, '', Target)).toHaveLength(2)
    })
})

describe('text', () => {
    test('describes the progress', () => {
        expect(progressText({ phase: 'roles', done: 2, total: 9 })).toBe(
            'Criando cargos: 2 de 9',
        )
        expect(
            progressText({
                phase: 'roles',
                done: 2,
                total: 9,
                waitingMs: 4500,
            }),
        ).toContain('pausa de 5 s')
    })

    test('lists only what happened', async () => {
        const lines = resultLines(await run(fakeDiscord()))
        expect(lines[0]).toBe('Cargos: 2')
        expect(lines.at(-1)).toContain('cargos de bots')
    })
})
