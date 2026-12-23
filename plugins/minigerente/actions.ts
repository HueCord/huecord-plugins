import { emptyFilter, filterSummary, parseDate, parseKinds } from './filters'
import { deleteMessages, Paces, runEach } from './runner'
import { count, resultText } from './text'
import type { MessageFilter } from './filters'
import type { Env, Job, JobEnd, JobKind, Pace, RestApi } from './runner'
import type { TaskInfo, Tasks } from './tasks'

export type Variant = 'success' | 'critical'

export interface Deps {
    api(): RestApi
    env: Env
    userId(): string | undefined
    confirm(title: string, body: string, action: string): Promise<boolean>
    notify(text: string, variant?: Variant): void
    tasks: Tasks
}

export interface CleanTarget {
    channelId: string | null
    guildId: string | null
    name?: string
}

export interface CleanForm {
    amount?: string
    since?: string
    sinceMs?: number
    until?: string
    containing?: string
    kinds?: string
    keepPinned?: boolean
    wholeGuild?: boolean
}

export interface Guild {
    id: string
    name: string
    owner: boolean
}

const ChannelType = { DM: 1, GROUP_DM: 3 } as const
const GuildPage = 200
const MaxListedNames = 10

export type RelationKind = 'friends' | 'incoming' | 'outgoing' | 'blocked'

export const RelationActions: Record<
    RelationKind,
    {
        type: number
        label: string
        description: string
        confirm: string
        verb: string
        items: readonly [string, string]
        empty: string
        info: TaskInfo
    }
> = {
    friends: {
        type: 1,
        label: 'Remover amigos',
        description: 'Desfaz a amizade com todos os seus amigos',
        confirm: 'Remover amigos',
        verb: 'Remover',
        items: ['amigo', 'amigos'],
        empty: 'Você não tem amigos para remover.',
        info: {
            title: 'Removendo amigos',
            noun: ['amigo removido', 'amigos removidos'],
        },
    },
    incoming: {
        type: 3,
        label: 'Recusar pedidos recebidos',
        description: 'Recusa todos os pedidos de amizade que chegaram',
        confirm: 'Recusar pedidos',
        verb: 'Recusar',
        items: ['pedido de amizade', 'pedidos de amizade'],
        empty: 'Você não tem pedidos de amizade recebidos.',
        info: {
            title: 'Recusando pedidos',
            noun: ['pedido recusado', 'pedidos recusados'],
        },
    },
    outgoing: {
        type: 4,
        label: 'Cancelar pedidos enviados',
        description: 'Cancela todos os pedidos de amizade que você enviou',
        confirm: 'Cancelar pedidos',
        verb: 'Cancelar',
        items: ['pedido enviado', 'pedidos enviados'],
        empty: 'Você não tem pedidos de amizade enviados.',
        info: {
            title: 'Cancelando pedidos',
            noun: ['pedido cancelado', 'pedidos cancelados'],
        },
    },
    blocked: {
        type: 2,
        label: 'Desbloquear todos',
        description: 'Desbloqueia todos os usuários bloqueados',
        confirm: 'Desbloquear usuários',
        verb: 'Desbloquear',
        items: ['usuário', 'usuários'],
        empty: 'Você não tem usuários bloqueados.',
        info: {
            title: 'Desbloqueando usuários',
            noun: ['usuário desbloqueado', 'usuários desbloqueados'],
        },
    },
}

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

export function readFilter(form: CleanForm): MessageFilter | string {
    const filter = emptyFilter()

    const amount = form.amount?.trim()
    if (amount) {
        const n = Number(amount)
        if (!Number.isInteger(n) || n < 1)
            return 'A quantidade precisa ser um número inteiro maior que zero.'
        filter.limit = n
    }

    if (form.sinceMs !== undefined) filter.after = form.sinceMs

    for (const [label, value, end] of [
        ['Desde', form.since, false],
        ['Até', form.until, true],
    ] as const) {
        const text = value?.trim()
        if (!text) continue
        const ms = parseDate(text, end)
        if (Number.isNaN(ms))
            return `Data inválida em "${label}": use dd/mm/aaaa.`
        if (end) filter.before = ms
        else filter.after = ms
    }
    if (
        filter.after !== null &&
        filter.before !== null &&
        filter.after > filter.before
    )
        return 'A data "Desde" precisa ser antes da data "Até".'

    const kinds = form.kinds?.trim()
    if (kinds) {
        const { kinds: has, invalid } = parseKinds(kinds)
        if (invalid.length)
            return `Tipo desconhecido: ${invalid.join(', ')}. Use anexo, imagem, vídeo, link, embed ou figurinha.`
        filter.has = has
    }

    filter.content = form.containing?.trim() ?? ''
    filter.keepPinned = !!form.keepPinned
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

export function createActions(deps: Deps) {
    const { tasks, notify } = deps

    const busyText = () =>
        `Já tem uma tarefa rodando (${tasks.current()!.info.title}). Pare ela antes de começar outra.`

    const begin = () => {
        if (tasks.current()) {
            notify(busyText(), 'critical')
            return undefined
        }
        const userId = deps.userId()
        if (!userId) notify('Não consegui identificar a sua conta.', 'critical')
        return userId
    }

    const launch = (
        userId: string,
        kind: JobKind,
        info: TaskInfo,
        work: (job: Job, api: RestApi) => Promise<JobEnd>,
    ) => {
        if (tasks.closed()) return
        if (deps.userId() !== userId)
            return notify(
                'A conta mudou antes de começar. Nada foi feito.',
                'critical',
            )
        const api = guarded(deps.api(), () => deps.userId() === userId)
        const started = tasks.start(
            kind,
            info,
            job => work(job, api),
            (task, end) =>
                notify(
                    resultText(task, end),
                    end === null || end === 'stopped' ? 'success' : 'critical',
                ),
        )
        if (!started) notify(busyText(), 'critical')
    }

    const runDeletes =
        <T>(
            path: (item: T) => string,
            delay: Pace,
            {
                query,
                ...options
            }: {
                query?: (item: T) => Record<string, string> | undefined
                body?: unknown
                context?: Record<string, string>
            } = {},
        ) =>
        (items: T[]) =>
        (job: Job, api: RestApi) =>
            runEach(
                job,
                items,
                item =>
                    api.del(path(item), { ...options, query: query?.(item) }),
                delay,
                deps.env,
            )

    const list = async (path: string, query?: Record<string, string>) => {
        const reply = await deps.api().get(path, query)
        if (reply.status === 200 && Array.isArray(reply.body))
            return reply.body as any[]
        notify(
            `Não consegui carregar a lista do Discord (HTTP ${reply.status}). Tente de novo.`,
            'critical',
        )
        return null
    }

    const fetchGuilds = async (): Promise<Guild[] | null> => {
        const guilds: Guild[] = []
        for (let after: string | undefined; ; ) {
            const page = await list('/users/@me/guilds', {
                limit: String(GuildPage),
                ...(after ? { after } : {}),
            })
            if (!page) return null
            guilds.push(
                ...page.map(g => ({
                    id: String(g.id),
                    name: String(g.name ?? g.id),
                    owner: !!g.owner,
                })),
            )
            if (page.length < GuildPage) return guilds
            after = page.at(-1).id
        }
    }

    return {
        fetchGuilds,

        stop: () => tasks.stop(),

        async closeDms(groups: boolean) {
            const userId = begin()
            if (!userId) return
            const channels = await list('/users/@me/channels')
            if (!channels) return
            const dms = channels.filter(c => c.type === ChannelType.DM)
            const groupDms = groups
                ? channels.filter(c => c.type === ChannelType.GROUP_DM)
                : []
            if (!dms.length && !groupDms.length)
                return notify(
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
                userId,
                'dms',
                { title: 'Fechando DMs', noun: ['DM fechada', 'DMs fechadas'] },
                runDeletes<any>(c => `/channels/${c.id}`, Paces.closeDm, {
                    query: c =>
                        c.type === ChannelType.GROUP_DM
                            ? { silent: 'true' }
                            : undefined,
                })([...dms, ...groupDms]),
            )
        },

        async closeConversation(channelId: string, group: boolean) {
            const userId = begin()
            if (!userId) return
            const confirmed = group
                ? await deps.confirm(
                      'Sair do grupo',
                      'Sair deste grupo sem avisar ninguém? Para voltar, alguém precisa te adicionar de novo.',
                      'Sair',
                  )
                : await deps.confirm(
                      'Fechar DM',
                      'Fechar esta DM? As mensagens não são apagadas.',
                      'Fechar',
                  )
            if (!confirmed) return

            launch(
                userId,
                'dms',
                group
                    ? {
                          title: 'Saindo do grupo',
                          noun: ['grupo deixado', 'grupos deixados'],
                      }
                    : {
                          title: 'Fechando a DM',
                          noun: ['DM fechada', 'DMs fechadas'],
                      },
                runDeletes<string>(id => `/channels/${id}`, Paces.closeDm, {
                    query: () => (group ? { silent: 'true' } : undefined),
                })([channelId]),
            )
        },

        async cleanMessages(target: CleanTarget, form: CleanForm) {
            const filter = readFilter(form)
            if (typeof filter === 'string') return notify(filter, 'critical')
            if (form.wholeGuild && !target.guildId)
                return notify(
                    '"Servidor inteiro" só funciona dentro de um servidor.',
                    'critical',
                )
            if (!form.wholeGuild && !target.channelId)
                return notify(
                    'Não consegui identificar esta conversa.',
                    'critical',
                )
            const userId = begin()
            if (!userId) return

            const where = form.wholeGuild
                ? 'em todos os canais deste servidor'
                : 'nesta conversa'
            const question = `Apagar ${filterSummary(filter)} ${where}? Isso não pode ser desfeito.`
            if (!(await deps.confirm('Apagar mensagens', question, 'Apagar')))
                return

            const scope = {
                channelId: form.wholeGuild ? null : target.channelId,
                guildId: target.guildId,
            }
            launch(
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
                        { userId, target: scope, filter },
                        deps.env,
                    ),
            )
        },

        async leaveGuilds(keepIds: Iterable<string>) {
            const userId = begin()
            if (!userId) return
            const keep = new Set(keepIds)
            const guilds = await fetchGuilds()
            if (!guilds) return
            const leaving = guilds.filter(g => !g.owner && !keep.has(g.id))
            if (!leaving.length) return notify('Não há servidores para sair.')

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
                userId,
                'guilds',
                {
                    title: 'Saindo de servidores',
                    noun: ['servidor deixado', 'servidores deixados'],
                },
                runDeletes<Guild>(
                    g => `/users/@me/guilds/${g.id}`,
                    Paces.leaveGuild,
                    { body: { lurking: false } },
                )(leaving),
            )
        },

        async relations(kind: RelationKind) {
            const action = RelationActions[kind]
            const userId = begin()
            if (!userId) return
            const relations = await list('/users/@me/relationships')
            if (!relations) return
            const targets = relations.filter(r => r.type === action.type)
            if (!targets.length) return notify(action.empty)
            const question = `${action.verb} ${count(targets.length, action.items)}?`
            if (!(await deps.confirm(action.confirm, question, action.verb)))
                return

            launch(
                userId,
                'friends',
                action.info,
                runDeletes<any>(
                    r => `/users/@me/relationships/${r.id}`,
                    Paces.relationship,
                    { context: { location: 'Friends' } },
                )(targets),
            )
        },
    }
}

export type Actions = ReturnType<typeof createActions>
