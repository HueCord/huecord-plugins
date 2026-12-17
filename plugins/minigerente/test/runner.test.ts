import { describe, expect, test } from 'bun:test'
import { emptyFilter, snowflakeAt } from '../filters'
import { createJob, deleteMessages, runEach } from '../runner'
import type { Env, Reply, RestApi } from '../runner'

function env() {
    const waits: number[] = []
    const value: Env = {
        sleep: async ms => {
            waits.push(ms)
        },
        random: () => 0,
    }
    return { env: value, waits }
}

const reply = (status: number, body: any = null): Reply => ({ status, body })

describe('runEach', () => {
    test('conta sucessos, ignora o que já não existe e para em falhas seguidas', async () => {
        const { env: e } = env()
        const job = createJob('dms')
        const statuses = [204, 404, 500]
        const end = await runEach(
            job,
            [1, 2, 3],
            async i => reply(statuses[i - 1]!),
            [10, 0],
            e,
        )
        expect(end).toBeNull()
        expect([job.total, job.done, job.ok, job.failed]).toEqual([3, 3, 2, 1])

        const broken = createJob('dms')
        const items = Array.from({ length: 30 }, (_, i) => i)
        expect(
            await runEach(broken, items, async () => reply(500), [0, 0], e),
        ).toBe('error')
        expect(broken.done).toBe(10)
    })

    test('espera o tempo pedido pelo Discord e tenta de novo', async () => {
        const { env: e, waits } = env()
        const job = createJob('guilds')
        let calls = 0
        const end = await runEach(
            job,
            ['a'],
            async () =>
                ++calls === 1 ? reply(429, { retry_after: 2.5 }) : reply(204),
            [0, 0],
            e,
        )
        expect(end).toBeNull()
        expect(calls).toBe(2)
        expect(waits.reduce((sum, ms) => sum + ms, 0)).toBe(3000)
        expect(job.ok).toBe(1)
    })

    test('sessão expirada encerra e parar interrompe', async () => {
        const { env: e } = env()
        expect(
            await runEach(
                createJob('friends'),
                [1],
                async () => reply(401),
                [0, 0],
                e,
            ),
        ).toBe('auth')

        const job = createJob('friends')
        const end = await runEach(
            job,
            [1, 2, 3],
            async () => {
                job.stopped = true
                return reply(204)
            },
            [0, 0],
            e,
        )
        expect(end).toBe('stopped')
        expect(job.done).toBe(1)
    })
})

interface FakeMessage {
    id: string
    channel_id: string
    author: { id: string }
    type: number
    content: string
}

function fakeDiscord(
    messages: FakeMessage[],
    { search = true, forbidden = new Set<string>() } = {},
) {
    const store = [...messages]
    const deleted: string[] = []
    const api: RestApi = {
        async get(path, query = {}) {
            if (path.endsWith('/messages/search')) {
                if (!search) return reply(403, { code: 50001 })
                const max = query.max_id ? BigInt(query.max_id) : null
                const hits = store
                    .filter(
                        m =>
                            m.author.id === query.author_id &&
                            (!max || BigInt(m.id) < max),
                    )
                    .sort((a, b) => (BigInt(b.id) > BigInt(a.id) ? 1 : -1))
                return reply(200, {
                    total_results: hits.length,
                    messages: hits.slice(0, 25).map(m => [{ ...m, hit: true }]),
                })
            }
            const before = query.before ? BigInt(query.before) : null
            const page = store
                .filter(m => !before || BigInt(m.id) < before)
                .sort((a, b) => (BigInt(b.id) > BigInt(a.id) ? 1 : -1))
                .slice(0, Number(query.limit ?? 50))
            return reply(200, page)
        },
        async del(path) {
            const [, , channelId, , id] = path.split('/')
            if (forbidden.has(channelId!)) return reply(403, { code: 50013 })
            const index = store.findIndex(m => m.id === id)
            if (index < 0) return reply(404, { code: 10008 })
            store.splice(index, 1)
            deleted.push(id!)
            return reply(204)
        },
    }
    return { api, store, deleted }
}

const base = new Date(2025, 0, 1).getTime()
const msg = (
    n: number,
    author = 'me',
    extra: Partial<FakeMessage> = {},
): FakeMessage => ({
    id: snowflakeAt(base + n * 60_000),
    channel_id: 'c1',
    author: { id: author },
    type: 0,
    content: `mensagem ${n}`,
    ...extra,
})

describe('deleteMessages', () => {
    test('apaga só as suas mensagens que podem ser apagadas, passando por várias páginas', async () => {
        const messages = [
            ...Array.from({ length: 40 }, (_, i) => msg(i)),
            msg(100, 'outro'),
            msg(101, 'me', { type: 3 }),
        ]
        const discord = fakeDiscord(messages)
        const job = createJob('msgs')
        const end = await deleteMessages(
            job,
            discord.api,
            {
                userId: 'me',
                target: { channelId: 'c1', guildId: null },
                filter: emptyFilter(),
            },
            env().env,
        )
        expect(end).toBeNull()
        expect(job.ok).toBe(40)
        expect(job.skipped).toBe(1)
        expect(discord.store.map(m => m.author.id).sort()).toEqual([
            'me',
            'outro',
        ])
    })

    test('respeita a quantidade pedida, começando pelas mais recentes', async () => {
        const discord = fakeDiscord(
            Array.from({ length: 10 }, (_, i) => msg(i)),
        )
        const job = createJob('msgs')
        await deleteMessages(
            job,
            discord.api,
            {
                userId: 'me',
                target: { channelId: 'c1', guildId: null },
                filter: { ...emptyFilter(), limit: 3 },
            },
            env().env,
        )
        expect(job.ok).toBe(3)
        expect(discord.deleted).toEqual([msg(9).id, msg(8).id, msg(7).id])
    })

    test('sem pesquisa na conversa, percorre o histórico e respeita a data inicial', async () => {
        const discord = fakeDiscord(
            Array.from({ length: 130 }, (_, i) =>
                msg(i, i % 2 ? 'me' : 'outro'),
            ),
            { search: false },
        )
        const job = createJob('msgs')
        const end = await deleteMessages(
            job,
            discord.api,
            {
                userId: 'me',
                target: { channelId: 'c1', guildId: null },
                filter: { ...emptyFilter(), after: base + 100 * 60_000 },
            },
            env().env,
        )
        expect(end).toBeNull()
        expect(job.ok).toBe(15)
        expect(
            discord.deleted.every(id => BigInt(id) >= BigInt(msg(100).id)),
        ).toBe(true)
    })

    test('servidor inteiro sem pesquisa avisa em vez de varrer', async () => {
        const discord = fakeDiscord([msg(1)], { search: false })
        const end = await deleteMessages(
            createJob('msgs'),
            discord.api,
            {
                userId: 'me',
                target: { channelId: null, guildId: 'g' },
                filter: emptyFilter(),
            },
            env().env,
        )
        expect(end).toBe('nosearch')
    })

    test('canal sem permissão só é tentado uma vez', async () => {
        const discord = fakeDiscord(
            [
                msg(1, 'me', { channel_id: 'trancado' }),
                msg(2, 'me', { channel_id: 'trancado' }),
                msg(3),
            ],
            { forbidden: new Set(['trancado']) },
        )
        const calls: string[] = []
        const del = discord.api.del
        discord.api.del = async (path, opts) => {
            calls.push(path)
            return del(path, opts)
        }
        const job = createJob('msgs')
        await deleteMessages(
            job,
            discord.api,
            {
                userId: 'me',
                target: { channelId: null, guildId: 'g' },
                filter: emptyFilter(),
            },
            env().env,
        )
        expect(job.ok).toBe(1)
        expect(calls.filter(path => path.includes('trancado'))).toHaveLength(1)
    })
})
