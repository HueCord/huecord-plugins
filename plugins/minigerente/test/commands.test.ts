import { describe, expect, test } from 'bun:test'
import { createCommands } from '../commands'
import { snowflakeAt } from '../filters'
import { createTasks } from '../tasks'
import type { Reply, RestApi } from '../runner'

const reply = (status: number, body: any = null): Reply => ({ status, body })

interface Control {
    user: string | undefined
    tasks: ReturnType<typeof createTasks>
}

function setup(
    data: Record<string, any>,
    {
        confirm = true,
        slow = false,
        onConfirm = () => {},
    }: {
        confirm?: boolean
        slow?: boolean
        onConfirm?: (control: Control) => void
    } = {},
) {
    const control = { user: 'me' } as Control
    const calls: string[] = []
    const said: string[] = []
    const asked: string[] = []
    const toasts: string[] = []
    const api: RestApi = {
        async get(path) {
            calls.push(`GET ${path}`)
            return reply(200, data[path] ?? [])
        },
        async del(path, options) {
            calls.push(
                `DELETE ${path}${options?.query ? `?${new URLSearchParams(options.query)}` : ''}`,
            )
            return reply(204)
        },
    }
    const tasks = createTasks()
    control.tasks = tasks
    const commands = createCommands({
        api: () => api,
        env: {
            sleep: () =>
                slow
                    ? new Promise(resolve => setTimeout(resolve, 1))
                    : Promise.resolve(),
            random: () => 0,
        },
        userId: () => control.user,
        confirm: async (title, body) => {
            asked.push(`${title} | ${body}`)
            onConfirm(control)
            return confirm
        },
        say: (_, text) => {
            said.push(text)
        },
        toast: text => {
            toasts.push(text)
        },
        tasks,
    })
    const run = async (
        name: string,
        args: Record<string, unknown> = {},
        channel: any = { id: 'c1' },
        wait = true,
    ) => {
        const command = commands.find(c => c.name === name)!
        await command.execute(
            Object.entries(args).map(([name, value]) => ({ name, value })),
            { channel },
        )
        if (wait) await tasks.idle()
    }
    return { run, calls, said, asked, toasts, tasks }
}

describe('/limpar-dms', () => {
    const channels = {
        '/users/@me/channels': [
            { id: 'd1', type: 1, recipients: [{ username: 'ana' }] },
            { id: 'd2', type: 1, recipients: [{ username: 'bia' }] },
            { id: 'g1', type: 3, name: 'Grupo', recipients: [] },
            { id: 'x', type: 0 },
        ],
    }

    test('pergunta antes e fecha só as DMs', async () => {
        const s = setup(channels)
        await s.run('limpar-dms')
        expect(s.asked).toEqual([
            'Fechar DMs | Fechar 2 DMs? As mensagens não são apagadas.',
        ])
        expect(s.calls.filter(c => c.startsWith('DELETE'))).toEqual([
            'DELETE /channels/d1',
            'DELETE /channels/d2',
        ])
        expect(s.said.at(-1)).toContain('2 DMs fechadas')
    })

    test('com grupos, sai dos grupos sem avisar ninguém', async () => {
        const s = setup(channels)
        await s.run('limpar-dms', { grupos: true })
        expect(s.asked[0]).toContain('Fechar 2 DMs e sair de 1 grupo?')
        expect(s.calls).toContain('DELETE /channels/g1?silent=true')
    })

    test('cancelar não faz nada', async () => {
        const s = setup(channels, { confirm: false })
        await s.run('limpar-dms')
        expect(s.calls.filter(c => c.startsWith('DELETE'))).toEqual([])
        expect(s.said).toEqual([])
    })
})

describe('/sair-servidores', () => {
    test('mantém os seus servidores e os pedidos', async () => {
        const s = setup({
            '/users/@me/guilds': [
                { id: '11111111111111111', name: 'Meu', owner: true },
                { id: '22222222222222222', name: 'Manter' },
                { id: '33333333333333333', name: 'Sair' },
            ],
        })
        await s.run('sair-servidores', { manter: '22222222222222222' })
        expect(s.asked[0]).toContain('Sair de 1 servidor?')
        expect(s.asked[0]).toContain('Sair')
        expect(s.calls.filter(c => c.startsWith('DELETE'))).toEqual([
            'DELETE /users/@me/guilds/33333333333333333',
        ])
    })
})

describe('amigos', () => {
    const rels = {
        '/users/@me/relationships': [
            { id: 'a', type: 1 },
            { id: 'b', type: 1 },
            { id: 'c', type: 3 },
            { id: 'd', type: 2 },
        ],
    }

    test('/recusar-pedidos só mexe nos pedidos recebidos', async () => {
        const s = setup(rels)
        await s.run('recusar-pedidos')
        expect(s.calls.filter(c => c.startsWith('DELETE'))).toEqual([
            'DELETE /users/@me/relationships/c',
        ])
    })

    test('sem nada para fazer, só avisa', async () => {
        const s = setup(rels)
        await s.run('cancelar-pedidos')
        expect(s.asked).toEqual([])
        expect(s.said).toEqual(['Você não tem pedidos de amizade enviados.'])
    })
})

describe('/limpar-mensagens', () => {
    test('recusa data inválida e tipo desconhecido sem perguntar', async () => {
        const s = setup({})
        await s.run('limpar-mensagens', { desde: '31/02/2025' })
        await s.run('limpar-mensagens', { tipo: 'gato' })
        expect(s.asked).toEqual([])
        expect(s.said).toEqual([
            'Data inválida em "desde": use dd/mm/aaaa.',
            'Tipo desconhecido: gato. Use anexo, imagem, vídeo, link, embed ou figurinha.',
        ])
    })

    test('servidor inteiro só dentro de um servidor', async () => {
        const s = setup({})
        await s.run('limpar-mensagens', { 'servidor-inteiro': true })
        expect(s.said).toEqual([
            '"servidor-inteiro" só funciona dentro de um servidor.',
        ])
    })

    test('apaga as suas mensagens desta conversa', async () => {
        const mine = {
            id: snowflakeAt(Date.now()),
            channel_id: 'c1',
            author: { id: 'me' },
            type: 0,
            content: 'oi',
        }
        const s = setup({
            '/channels/c1/messages/search': {
                total_results: 1,
                messages: [[{ ...mine, hit: true }]],
            },
        })
        await s.run('limpar-mensagens', { quantidade: 1 })
        expect(s.asked).toEqual([
            'Apagar mensagens | Apagar a mais recente nesta conversa? Isso não pode ser desfeito.',
        ])
        expect(s.calls).toContain(`DELETE /channels/c1/messages/${mine.id}`)
        expect(s.said.at(-1)).toContain('1 mensagem apagada')
        expect(s.toasts).toHaveLength(1)
    })
})

describe('tarefas', () => {
    test('uma por vez e dá para parar', async () => {
        const s = setup(
            {
                '/users/@me/relationships': [
                    ...Array.from({ length: 50 }, (_, i) => ({
                        id: `f${i}`,
                        type: 1,
                    })),
                    { id: 'b', type: 2 },
                ],
            },
            { slow: true },
        )
        const first = s.run('remover-amigos')
        while (!s.tasks.current())
            await new Promise(resolve => setTimeout(resolve, 1))

        await s.run('desbloquear-todos', {}, { id: 'c1' }, false)
        expect(s.said).toContain(
            'Já tem uma tarefa rodando (Removendo amigos). Use /gerente-parar para parar.',
        )

        await s.run('gerente-parar', {}, { id: 'c1' }, false)
        await first
        expect(s.said.at(-1)).toStartWith('**Removendo amigos** parado:')
        expect(s.calls.filter(c => c.includes('relationships/b'))).toEqual([])
        expect(s.calls.filter(c => c.startsWith('DELETE')).length).toBeLessThan(
            50,
        )
    })
})

describe('proteções dos comandos', () => {
    const guilds = {
        '/users/@me/guilds': [
            { id: '11111111111111111', name: 'Meu', owner: true },
            { id: '22222222222222222', name: 'Manter' },
            { id: '33333333333333333', name: 'Sair' },
        ],
    }

    test('"manter" com algo que não é ID de servidor seu não pergunta nem sai', async () => {
        const s = setup(guilds)
        await s.run('sair-servidores', { manter: 'Manter' })
        await s.run('sair-servidores', { manter: '22222222222222229' })
        expect(s.asked).toEqual([])
        expect(s.said).toEqual([
            'Em "manter", use só IDs de servidores (números): Manter.',
            'Você não está nestes servidores: 22222222222222229. Confira os IDs em "manter".',
        ])
    })

    test('a confirmação mostra quais servidores ficam', async () => {
        const s = setup(guilds)
        await s.run('sair-servidores', { manter: '22222222222222222' })
        expect(s.asked[0]).toContain('Ficam 2 servidores: Meu, Manter')
    })

    test('trocar de conta antes de confirmar não mexe na outra conta', async () => {
        const s = setup(
            { '/users/@me/relationships': [{ id: 'a', type: 1 }] },
            {
                onConfirm: ctx => {
                    ctx.user = 'outra'
                },
            },
        )
        await s.run('remover-amigos')
        expect(s.calls.filter(c => c.startsWith('DELETE'))).toEqual([])
    })

    test('desligar o plugin durante a confirmação não começa nada', async () => {
        const s = setup(
            { '/users/@me/relationships': [{ id: 'a', type: 1 }] },
            { onConfirm: ctx => ctx.tasks.close() },
        )
        await s.run('remover-amigos')
        expect(s.calls.filter(c => c.startsWith('DELETE'))).toEqual([])
        expect(s.tasks.current()).toBeNull()
    })

    test('num canal de servidor, pesquisa no servidor só neste canal', async () => {
        const s = setup({})
        await s.run(
            'limpar-mensagens',
            { 'manter-fixadas': 'true', quantidade: '5' },
            { id: 'c9', guild_id: 'g1' },
        )
        expect(s.asked[0]).toBe(
            'Apagar mensagens | Apagar as 5 mais recentes · mantendo as fixadas nesta conversa? Isso não pode ser desfeito.',
        )
        expect(s.calls).toContain('GET /guilds/g1/messages/search')
    })
})
