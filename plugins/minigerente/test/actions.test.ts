import { describe, expect, test } from 'bun:test'
import { createActions, readFilter } from '../actions'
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
    const asked: string[] = []
    const notes: string[] = []
    const contexts: Record<string, string>[] = []
    const api: RestApi = {
        async get(path) {
            calls.push(`GET ${path}`)
            return reply(200, data[path] ?? [])
        },
        async del(path, options) {
            if (options?.context) contexts.push(options.context)
            calls.push(
                `DELETE ${path}${options?.query ? `?${new URLSearchParams(options.query)}` : ''}`,
            )
            return reply(204)
        },
    }
    const tasks = createTasks()
    control.tasks = tasks
    const actions = createActions({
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
        notify: text => {
            notes.push(text)
        },
        tasks,
    })
    const deletes = () => calls.filter(c => c.startsWith('DELETE'))
    return { actions, calls, deletes, asked, notes, tasks, control, contexts }
}

describe('fechar DMs', () => {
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
        await s.actions.closeDms(false)
        await s.tasks.idle()
        expect(s.asked).toEqual([
            'Fechar DMs | Fechar 2 DMs? As mensagens não são apagadas.',
        ])
        expect(s.deletes()).toEqual([
            'DELETE /channels/d1',
            'DELETE /channels/d2',
        ])
        expect(s.notes.at(-1)).toContain('2 DMs fechadas')
    })

    test('com grupos, sai dos grupos sem avisar ninguém', async () => {
        const s = setup(channels)
        await s.actions.closeDms(true)
        await s.tasks.idle()
        expect(s.asked[0]).toContain('Fechar 2 DMs e sair de 1 grupo?')
        expect(s.calls).toContain('DELETE /channels/g1?silent=true')
    })

    test('cancelar não faz nada', async () => {
        const s = setup(channels, { confirm: false })
        await s.actions.closeDms(false)
        await s.tasks.idle()
        expect(s.deletes()).toEqual([])
        expect(s.notes).toEqual([])
    })
})

describe('sair de servidores', () => {
    const guilds = {
        '/users/@me/guilds': [
            { id: '11111111111111111', name: 'Meu', owner: true },
            { id: '22222222222222222', name: 'Manter' },
            { id: '33333333333333333', name: 'Sair' },
        ],
    }

    test('lista os servidores com quem é dono', async () => {
        const s = setup(guilds)
        expect(await s.actions.fetchGuilds()).toEqual([
            { id: '11111111111111111', name: 'Meu', owner: true },
            { id: '22222222222222222', name: 'Manter', owner: false },
            { id: '33333333333333333', name: 'Sair', owner: false },
        ])
    })

    test('mantém os seus servidores e os escolhidos', async () => {
        const s = setup(guilds)
        await s.actions.leaveGuilds(['22222222222222222'])
        await s.tasks.idle()
        expect(s.asked[0]).toContain('Sair de 1 servidor?')
        expect(s.asked[0]).toContain('Ficam 2 servidores: Meu, Manter')
        expect(s.deletes()).toEqual([
            'DELETE /users/@me/guilds/33333333333333333',
        ])
    })

    test('mantendo todos, só avisa', async () => {
        const s = setup(guilds)
        await s.actions.leaveGuilds(['22222222222222222', '33333333333333333'])
        expect(s.asked).toEqual([])
        expect(s.notes).toEqual(['Não há servidores para sair.'])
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

    test('recusar pedidos só mexe nos pedidos recebidos', async () => {
        const s = setup(rels)
        await s.actions.relations('incoming')
        await s.tasks.idle()
        expect(s.deletes()).toEqual(['DELETE /users/@me/relationships/c'])
    })

    test('remove como a tela de amigos do Discord', async () => {
        const s = setup(rels)
        await s.actions.relations('incoming')
        await s.tasks.idle()
        expect(s.contexts).toEqual([{ location: 'Friends' }])
    })

    test('sem nada para fazer, só avisa', async () => {
        const s = setup(rels)
        await s.actions.relations('outgoing')
        expect(s.asked).toEqual([])
        expect(s.notes).toEqual(['Você não tem pedidos de amizade enviados.'])
    })
})

describe('readFilter', () => {
    test('recusa data inválida, tipo desconhecido e quantidade errada', () => {
        expect(readFilter({ since: '31/02/2025' })).toBe(
            'Data inválida em "Desde": use dd/mm/aaaa.',
        )
        expect(readFilter({ kinds: 'gato' })).toBe(
            'Tipo desconhecido: gato. Use anexo, imagem, vídeo, link, embed ou figurinha.',
        )
        expect(readFilter({ amount: '0' })).toBe(
            'A quantidade precisa ser um número inteiro maior que zero.',
        )
        expect(readFilter({ since: '02/01/2025', until: '01/01/2025' })).toBe(
            'A data "Desde" precisa ser antes da data "Até".',
        )
    })

    test('campos vazios viram um filtro sem limites', () => {
        const filter = readFilter({ amount: ' ', containing: '  oi ' })
        expect(typeof filter).toBe('object')
        if (typeof filter === 'string') return
        expect(filter.limit).toBeNull()
        expect(filter.content).toBe('oi')
    })
})

describe('limpar mensagens', () => {
    test('erro no formulário avisa sem perguntar', async () => {
        const s = setup({})
        await s.actions.cleanMessages(
            { channelId: 'c1', guildId: null },
            { kinds: 'gato' },
        )
        expect(s.asked).toEqual([])
        expect(s.notes).toEqual([
            'Tipo desconhecido: gato. Use anexo, imagem, vídeo, link, embed ou figurinha.',
        ])
    })

    test('servidor inteiro só dentro de um servidor', async () => {
        const s = setup({})
        await s.actions.cleanMessages(
            { channelId: 'c1', guildId: null },
            { wholeGuild: true },
        )
        expect(s.notes).toEqual([
            '"Servidor inteiro" só funciona dentro de um servidor.',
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
        await s.actions.cleanMessages(
            { channelId: 'c1', guildId: null },
            { amount: '1' },
        )
        await s.tasks.idle()
        expect(s.asked).toEqual([
            'Apagar mensagens | Apagar a mais recente nesta conversa? Isso não pode ser desfeito.',
        ])
        expect(s.calls).toContain(`DELETE /channels/c1/messages/${mine.id}`)
        expect(s.notes.at(-1)).toContain('1 mensagem apagada')
    })

    test('num canal de servidor, pesquisa no servidor só neste canal', async () => {
        const s = setup({})
        await s.actions.cleanMessages(
            { channelId: 'c9', guildId: 'g1' },
            { keepPinned: true, amount: '5' },
        )
        await s.tasks.idle()
        expect(s.asked[0]).toBe(
            'Apagar mensagens | Apagar as 5 mais recentes · mantendo as fixadas nesta conversa? Isso não pode ser desfeito.',
        )
        expect(s.calls).toContain('GET /guilds/g1/messages/search')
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
        await s.actions.relations('friends')
        expect(s.tasks.current()?.info.title).toBe('Removendo amigos')

        await s.actions.relations('blocked')
        expect(s.notes).toContain(
            'Já tem uma tarefa rodando (Removendo amigos). Pare ela antes de começar outra.',
        )

        expect(s.actions.stop()).toBe(true)
        await s.tasks.idle()
        expect(s.notes.at(-1)).toStartWith('Removendo amigos parado:')
        expect(s.calls.filter(c => c.includes('relationships/b'))).toEqual([])
        expect(s.deletes().length).toBeLessThan(50)
    })
})

describe('proteções', () => {
    test('trocar de conta antes de confirmar não mexe na outra conta', async () => {
        const s = setup(
            { '/users/@me/relationships': [{ id: 'a', type: 1 }] },
            {
                onConfirm: ctx => {
                    ctx.user = 'outra'
                },
            },
        )
        await s.actions.relations('friends')
        await s.tasks.idle()
        expect(s.deletes()).toEqual([])
        expect(s.notes).toEqual([
            'A conta mudou antes de começar. Nada foi feito.',
        ])
    })

    test('desligar o plugin durante a confirmação não começa nada', async () => {
        const s = setup(
            { '/users/@me/relationships': [{ id: 'a', type: 1 }] },
            { onConfirm: ctx => ctx.tasks.close() },
        )
        await s.actions.relations('friends')
        await s.tasks.idle()
        expect(s.deletes()).toEqual([])
        expect(s.tasks.current()).toBeNull()
    })

    test('sem conta, não faz nada', async () => {
        const s = setup({ '/users/@me/relationships': [{ id: 'a', type: 1 }] })
        s.control.user = undefined
        await s.actions.relations('friends')
        expect(s.calls).toEqual([])
        expect(s.notes).toEqual(['Não consegui identificar a sua conta.'])
    })
})

describe('fechar uma conversa', () => {
    test('fecha só a DM escolhida, depois de confirmar', async () => {
        const { actions, deletes, asked, tasks } = setup({})
        await actions.closeConversation('d1', false)
        await tasks.idle()
        expect(asked).toHaveLength(1)
        expect(deletes()).toEqual(['DELETE /channels/d1'])
    })

    test('sai do grupo em silêncio', async () => {
        const { actions, deletes, tasks } = setup({})
        await actions.closeConversation('g1', true)
        await tasks.idle()
        expect(deletes()).toEqual(['DELETE /channels/g1?silent=true'])
    })

    test('não faz nada sem confirmação', async () => {
        const { actions, deletes } = setup({}, { confirm: false })
        await actions.closeConversation('d1', false)
        expect(deletes()).toEqual([])
    })
})

test('sem canal só limpa se for o servidor inteiro', async () => {
    const { actions, calls, notes } = setup({})
    await actions.cleanMessages({ channelId: null, guildId: '9' }, {})
    expect(calls).toEqual([])
    expect(notes).toEqual(['Não consegui identificar esta conversa.'])
})
