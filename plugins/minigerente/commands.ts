import { emptyFilter, filterSummary, parseDate, parseKinds } from './filters'
import { deleteMessages, Paces, runEach } from './runner'
import { count, resultText, startText, statusText } from './text'
import type { MessageFilter } from './filters'
import type { Env, Job, JobEnd, JobKind, Pace, RestApi } from './runner'
import type { TaskInfo, Tasks } from './tasks'

export const OptionType = { STRING: 3, INTEGER: 4, BOOLEAN: 5 } as const

export interface CommandOption {
    name: string
    description: string
    type: (typeof OptionType)[keyof typeof OptionType]
    required?: boolean
}

export interface CommandArg {
    name: string
    value: unknown
}

export interface CommandContext {
    channel: { id: string; guild_id?: string | null }
}

export interface Command {
    name: string
    description: string
    options?: CommandOption[]
    execute(args: CommandArg[], ctx: CommandContext): Promise<void>
}

export interface Deps {
    api(): RestApi
    env: Env
    userId(): string | undefined
    confirm(title: string, body: string, action: string): Promise<boolean>
    say(channelId: string, text: string): void
    toast(text: string, variant: 'success' | 'critical'): void
    tasks: Tasks
}

const ChannelType = { DM: 1, GROUP_DM: 3 } as const
const Relation = { FRIEND: 1, BLOCKED: 2, INCOMING: 3, OUTGOING: 4 } as const
const GuildPage = 200
const MaxListedNames = 10

interface FriendAction {
    name: string
    description: string
    type: number
    confirm: string
    verb: string
    items: readonly [string, string]
    empty: string
    info: TaskInfo
}

const FriendActions: FriendAction[] = [
    {
        name: 'remover-amigos',
        description: 'Remove todos os seus amigos',
        type: Relation.FRIEND,
        confirm: 'Remover amigos',
        verb: 'Remover',
        items: ['amigo', 'amigos'],
        empty: 'Você não tem amigos para remover.',
        info: {
            title: 'Removendo amigos',
            noun: ['amigo removido', 'amigos removidos'],
        },
    },
    {
        name: 'recusar-pedidos',
        description: 'Recusa todos os pedidos de amizade recebidos',
        type: Relation.INCOMING,
        confirm: 'Recusar pedidos',
        verb: 'Recusar',
        items: ['pedido de amizade', 'pedidos de amizade'],
        empty: 'Você não tem pedidos de amizade recebidos.',
        info: {
            title: 'Recusando pedidos',
            noun: ['pedido recusado', 'pedidos recusados'],
        },
    },
    {
        name: 'cancelar-pedidos',
        description: 'Cancela todos os pedidos de amizade que você enviou',
        type: Relation.OUTGOING,
        confirm: 'Cancelar pedidos',
        verb: 'Cancelar',
        items: ['pedido enviado', 'pedidos enviados'],
        empty: 'Você não tem pedidos de amizade enviados.',
        info: {
            title: 'Cancelando pedidos',
            noun: ['pedido cancelado', 'pedidos cancelados'],
        },
    },
    {
        name: 'desbloquear-todos',
        description: 'Desbloqueia todos os usuários bloqueados',
        type: Relation.BLOCKED,
        confirm: 'Desbloquear usuários',
        verb: 'Desbloquear',
        items: ['usuário', 'usuários'],
        empty: 'Você não tem usuários bloqueados.',
        info: {
            title: 'Desbloqueando usuários',
            noun: ['usuário desbloqueado', 'usuários desbloqueados'],
        },
    },
]

const arg = (args: CommandArg[], name: string) =>
    args.find(a => a.name === name)?.value
const flag = (args: CommandArg[], name: string) => {
    const value = arg(args, name)
    return value === true || value === 'true'
}
const text = (args: CommandArg[], name: string) =>
    String(arg(args, name) ?? '').trim()

const listNames = (names: string[]) =>
    names.length > MaxListedNames
        ? `${names.slice(0, MaxListedNames).join(', ')} e mais ${names.length - MaxListedNames}`
        : names.join(', ')

const channelName = (channel: any) =>
    channel.name ||
    (channel.recipients ?? [])
        .map((user: any) => user.global_name || user.username)
        .filter(Boolean)
        .join(', ') ||
    channel.id

export function createCommands(deps: Deps): Command[] {
    const { tasks } = deps

    const busyText = () =>
        `Já tem uma tarefa rodando (${tasks.current()!.info.title}). Use /gerente-parar para parar.`

    const begin = (channelId: string) => {
        if (tasks.current()) {
            deps.say(channelId, busyText())
            return undefined
        }
        const userId = deps.userId()
        if (!userId)
            deps.say(channelId, 'Não consegui identificar a sua conta.')
        return userId
    }

    const launch = (
        channelId: string,
        userId: string,
        kind: JobKind,
        info: TaskInfo,
        work: (job: Job, api: RestApi) => Promise<JobEnd>,
    ) => {
        if (tasks.closed()) return
        if (deps.userId() !== userId)
            return deps.say(
                channelId,
                'A conta mudou antes de começar. Nada foi feito.',
            )
        const api = guarded(deps.api(), () => deps.userId() === userId)
        const started = tasks.start(
            kind,
            info,
            channelId,
            job => work(job, api),
            (task, end) => {
                const message = resultText(task, end)
                deps.say(task.channelId, message)
                deps.toast(
                    message.replaceAll('**', ''),
                    end === null || end === 'stopped' ? 'success' : 'critical',
                )
            },
        )
        if (!started) return deps.say(channelId, busyText())
        deps.say(channelId, startText(tasks.current()!))
    }

    const runDeletes =
        <T>(
            path: (item: T) => string,
            delay: Pace,
            query?: (item: T) => Record<string, string> | undefined,
            body?: unknown,
        ) =>
        (items: T[]) =>
        (job: Job, api: RestApi) =>
            runEach(
                job,
                items,
                item => api.del(path(item), { query: query?.(item), body }),
                delay,
                deps.env,
            )

    const list = async (
        channelId: string,
        path: string,
        query?: Record<string, string>,
    ) => {
        const reply = await deps.api().get(path, query)
        if (reply.status === 200 && Array.isArray(reply.body))
            return reply.body as any[]
        deps.say(
            channelId,
            `Não consegui carregar a lista do Discord (HTTP ${reply.status}). Tente de novo.`,
        )
        return null
    }

    const fetchGuilds = async (channelId: string) => {
        const guilds: any[] = []
        for (let after: string | undefined; ; ) {
            const page = await list(channelId, '/users/@me/guilds', {
                limit: String(GuildPage),
                ...(after ? { after } : {}),
            })
            if (!page) return null
            guilds.push(...page)
            if (page.length < GuildPage) return guilds
            after = page.at(-1).id
        }
    }

    const status: Command = {
        name: 'gerente',
        description:
            'Mostra a tarefa do MiniGerente que está rodando e os comandos',
        async execute(_, { channel }) {
            deps.say(
                channel.id,
                [
                    statusText(tasks.current()),
                    '',
                    '**Comandos do MiniGerente**',
                    ...commands
                        .filter(c => c !== status)
                        .map(c => `/${c.name} · ${c.description}`),
                ].join('\n'),
            )
        },
    }

    const stop: Command = {
        name: 'gerente-parar',
        description: 'Para a tarefa do MiniGerente que está rodando',
        async execute(_, { channel }) {
            deps.say(
                channel.id,
                tasks.stop()
                    ? 'Parando... aviso aqui quando terminar.'
                    : 'Nenhuma tarefa rodando.',
            )
        },
    }

    const closeDms: Command = {
        name: 'limpar-dms',
        description:
            'Fecha todas as suas DMs abertas (as mensagens continuam lá)',
        options: [
            {
                name: 'grupos',
                description: 'Também sair dos grupos',
                type: OptionType.BOOLEAN,
            },
        ],
        async execute(args, { channel }) {
            const userId = begin(channel.id)
            if (!userId) return
            const groups = flag(args, 'grupos')
            const channels = await list(channel.id, '/users/@me/channels')
            if (!channels) return
            const dms = channels.filter(c => c.type === ChannelType.DM)
            const groupDms = groups
                ? channels.filter(c => c.type === ChannelType.GROUP_DM)
                : []
            if (!dms.length && !groupDms.length)
                return deps.say(
                    channel.id,
                    groups
                        ? 'Você não tem DMs nem grupos abertos.'
                        : 'Você não tem DMs abertas.',
                )

            const parts = [
                ...(dms.length
                    ? [`fechar ${count(dms.length, ['DM', 'DMs'])}`]
                    : []),
                ...(groupDms.length
                    ? [`sair de ${count(groupDms.length, ['grupo', 'grupos'])}`]
                    : []),
            ].join(' e ')
            const question = `${parts.charAt(0).toUpperCase()}${parts.slice(1)}? As mensagens não são apagadas.`
            const groupNames = groupDms.length
                ? `\n\nGrupos: ${listNames(groupDms.map(channelName))}`
                : ''
            if (
                !(await deps.confirm(
                    'Fechar DMs',
                    `${question}${groupNames}`,
                    'Fechar',
                ))
            )
                return

            launch(
                channel.id,
                userId,
                'dms',
                { title: 'Fechando DMs', noun: ['DM fechada', 'DMs fechadas'] },
                runDeletes<any>(
                    c => `/channels/${c.id}`,
                    Paces.closeDm,
                    c =>
                        c.type === ChannelType.GROUP_DM
                            ? { silent: 'true' }
                            : undefined,
                )([...dms, ...groupDms]),
            )
        },
    }

    const deleteOwnMessages: Command = {
        name: 'limpar-mensagens',
        description: 'Apaga as suas mensagens nesta conversa',
        options: [
            {
                name: 'quantidade',
                description: 'Apagar só as últimas N mensagens',
                type: OptionType.INTEGER,
            },
            {
                name: 'desde',
                description: 'Só a partir desta data (dd/mm/aaaa)',
                type: OptionType.STRING,
            },
            {
                name: 'ate',
                description: 'Só até esta data (dd/mm/aaaa)',
                type: OptionType.STRING,
            },
            {
                name: 'contendo',
                description: 'Só mensagens com este texto',
                type: OptionType.STRING,
            },
            {
                name: 'tipo',
                description: 'anexo, imagem, vídeo, link, embed ou figurinha',
                type: OptionType.STRING,
            },
            {
                name: 'manter-fixadas',
                description: 'Não apagar mensagens fixadas',
                type: OptionType.BOOLEAN,
            },
            {
                name: 'servidor-inteiro',
                description: 'Apagar em todos os canais deste servidor',
                type: OptionType.BOOLEAN,
            },
        ],
        async execute(args, { channel }) {
            const userId = begin(channel.id)
            if (!userId) return
            const filter = readFilter(args)
            if (typeof filter === 'string') return deps.say(channel.id, filter)

            const guildId = channel.guild_id ?? null
            const wholeGuild = flag(args, 'servidor-inteiro')
            if (wholeGuild && !guildId)
                return deps.say(
                    channel.id,
                    '"servidor-inteiro" só funciona dentro de um servidor.',
                )

            const where = wholeGuild
                ? 'em todos os canais deste servidor'
                : 'nesta conversa'
            const summary = filterSummary(filter)
            const question = `Apagar ${summary} ${where}? Isso não pode ser desfeito.`
            if (!(await deps.confirm('Apagar mensagens', question, 'Apagar')))
                return

            const target = {
                channelId: wholeGuild ? null : channel.id,
                guildId,
            }
            launch(
                channel.id,
                userId,
                'msgs',
                {
                    title: 'Apagando mensagens',
                    noun: ['mensagem apagada', 'mensagens apagadas'],
                },
                (job, api) =>
                    deleteMessages(
                        job,
                        api,
                        { userId, target, filter },
                        deps.env,
                    ),
            )
        },
    }

    const leaveGuilds: Command = {
        name: 'sair-servidores',
        description:
            'Sai de todos os servidores, menos os seus e os que você escolher manter',
        options: [
            {
                name: 'manter',
                description:
                    'IDs dos servidores para manter, separados por espaço',
                type: OptionType.STRING,
            },
        ],
        async execute(args, { channel }) {
            const userId = begin(channel.id)
            if (!userId) return
            const tokens = text(args, 'manter')
                .split(/[\s,;]+/)
                .filter(Boolean)
            const notIds = tokens.filter(token => !/^\d{17,20}$/.test(token))
            if (notIds.length)
                return deps.say(
                    channel.id,
                    `Em "manter", use só IDs de servidores (números): ${notIds.join(', ')}.`,
                )
            const keep = new Set(tokens)
            const guilds = await fetchGuilds(channel.id)
            if (!guilds) return
            const unknown = [...keep].filter(
                id => !guilds.some(g => g.id === id),
            )
            if (unknown.length)
                return deps.say(
                    channel.id,
                    `Você não está nestes servidores: ${unknown.join(', ')}. Confira os IDs em "manter".`,
                )
            const leaving = guilds.filter(g => !g.owner && !keep.has(g.id))
            if (!leaving.length)
                return deps.say(channel.id, 'Não há servidores para sair.')

            const kept = guilds.filter(g => !leaving.includes(g))
            const body = [
                `Sair de ${count(leaving.length, ['servidor', 'servidores'])}?`,
                listNames(leaving.map(g => g.name)),
                ...(kept.length
                    ? [
                          `Ficam ${count(kept.length, ['servidor', 'servidores'])}: ${listNames(kept.map(g => g.name))}.`,
                      ]
                    : []),
            ].join('\n\n')
            if (!(await deps.confirm('Sair de servidores', body, 'Sair')))
                return

            launch(
                channel.id,
                userId,
                'guilds',
                {
                    title: 'Saindo de servidores',
                    noun: ['servidor deixado', 'servidores deixados'],
                },
                runDeletes<any>(
                    g => `/users/@me/guilds/${g.id}`,
                    Paces.leaveGuild,
                    undefined,
                    { lurking: false },
                )(leaving),
            )
        },
    }

    const friendCommands: Command[] = FriendActions.map(action => ({
        name: action.name,
        description: action.description,
        async execute(_, { channel }) {
            const userId = begin(channel.id)
            if (!userId) return
            const relations = await list(channel.id, '/users/@me/relationships')
            if (!relations) return
            const targets = relations.filter(r => r.type === action.type)
            if (!targets.length) return deps.say(channel.id, action.empty)
            const question = `${action.verb} ${count(targets.length, action.items)}?`
            if (!(await deps.confirm(action.confirm, question, action.verb)))
                return

            launch(
                channel.id,
                userId,
                'friends',
                action.info,
                runDeletes<any>(
                    r => `/users/@me/relationships/${r.id}`,
                    Paces.relationship,
                )(targets),
            )
        },
    }))

    const commands = [
        status,
        stop,
        closeDms,
        deleteOwnMessages,
        leaveGuilds,
        ...friendCommands,
    ]
    return commands
}

function readFilter(args: CommandArg[]): MessageFilter | string {
    const filter = emptyFilter()

    const amount = arg(args, 'quantidade')
    if (amount !== undefined && amount !== '') {
        const n = Number(amount)
        if (!Number.isInteger(n) || n < 1)
            return 'A quantidade precisa ser um número inteiro maior que zero.'
        filter.limit = n
    }

    for (const [name, end] of [
        ['desde', false],
        ['ate', true],
    ] as const) {
        const value = text(args, name)
        if (!value) continue
        const ms = parseDate(value, end)
        if (Number.isNaN(ms))
            return `Data inválida em "${name}": use dd/mm/aaaa.`
        if (end) filter.before = ms
        else filter.after = ms
    }
    if (
        filter.after !== null &&
        filter.before !== null &&
        filter.after > filter.before
    )
        return 'A data "desde" precisa ser antes da data "ate".'

    const kinds = text(args, 'tipo')
    if (kinds) {
        const { kinds: has, invalid } = parseKinds(kinds)
        if (invalid.length)
            return `Tipo desconhecido: ${invalid.join(', ')}. Use anexo, imagem, vídeo, link, embed ou figurinha.`
        filter.has = has
    }

    filter.content = text(args, 'contendo')
    filter.keepPinned = flag(args, 'manter-fixadas')
    return filter
}

function guarded(api: RestApi, sameAccount: () => boolean): RestApi {
    const denied = { status: 401, body: { message: 'A conta mudou' } }
    return {
        get: (path, query) =>
            sameAccount() ? api.get(path, query) : Promise.resolve(denied),
        del: (path, options) =>
            sameAccount() ? api.del(path, options) : Promise.resolve(denied),
    }
}
