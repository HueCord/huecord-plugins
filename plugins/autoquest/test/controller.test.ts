import { afterEach, describe, expect, test } from 'bun:test'
import { AutoOffText, createController, DefaultSettings } from '../controller'
import type { Controller, Settings } from '../controller'
import type { QuestApi, Reply } from '../discord'

const now = Date.parse('2026-12-17T12:00:00Z')

function raw(id: string, task: string, extra: Record<string, any> = {}) {
    return {
        id,
        config: {
            starts_at: '2026-12-01T00:00:00Z',
            expires_at: '2026-12-31T00:00:00Z',
            messages: { quest_name: `Missão ${id}` },
            rewards_config: { rewards: [{ type: 4, orb_quantity: 100 }] },
            task_config_v2: {
                join_operator: 'or',
                tasks: { [task]: { target: 30 } },
            },
        },
        user_status: extra.user_status ?? null,
    }
}

const list = (...quests: unknown[]): Reply => ({
    status: 200,
    body: { quests },
})

let controllers: Controller[] = []
afterEach(() => {
    for (const c of controllers) c.dispose()
    controllers = []
})

function setup({
    api = {},
    settings = {},
    premium = true,
    loggedOut = false,
    isPremium,
}: {
    api?: Partial<Record<keyof QuestApi, (...args: any[]) => Promise<Reply>>>
    settings?: Partial<Settings>
    premium?: boolean
    loggedOut?: boolean
    isPremium?: (userId: string) => Promise<boolean>
} = {}) {
    let clock = now
    const notes: [string, boolean][] = []
    const premiumChecks = { count: 0 }
    const calls: string[] = []
    const account: { user: string | undefined } = {
        user: loggedOut ? undefined : '1',
    }
    const base: Record<keyof QuestApi, (...args: any[]) => Promise<Reply>> = {
        fetchQuests: async () => list(),
        fetchStanding: async () => ({ status: 200, body: {} }),
        enroll: async () => ({ status: 200, body: {} }),
        videoProgress: async (_q, t: number) => ({
            status: 200,
            body: {
                progress: { WATCH_VIDEO: { value: t } },
                ...(t >= 30 ? { completed_at: 'x' } : {}),
            },
        }),
        claimReward: async () => ({
            status: 200,
            body: { claimed_at: 'x', entitlements: [], errors: [] },
        }),
        fetchRewardCode: async () => ({
            status: 200,
            body: { code: 'ABCD-1234' },
        }),
        consoleStart: async () => ({ status: 200, body: { started: true } }),
        consoleStop: async () => ({ status: 204, body: null }),
    }
    const wrapped = Object.fromEntries(
        Object.entries(base).map(([kind, fn]) => [
            kind,
            (...args: unknown[]) => {
                calls.push(kind)
                return (api[kind as keyof QuestApi] ?? fn)(...args)
            },
        ]),
    ) as unknown as QuestApi

    const desktop = {
        enroll: async () => {
            calls.push('desktop-enroll')
            return { status: 200, body: {} }
        },
        heartbeat: async (_q: unknown, terminal: boolean) => {
            calls.push(terminal ? 'heartbeat-terminal' : 'heartbeat')
            return {
                status: 200,
                body: {
                    progress: { PLAY_ON_DESKTOP: { value: 30 } },
                    completed_at: 'x',
                },
            }
        },
    }

    const controller = createController({
        api: wrapped,
        desktop,
        settings: () => ({ ...DefaultSettings, ...settings }),
        saveSettings: change => Object.assign(settings, change),
        isPremium: async userId => {
            premiumChecks.count++
            return isPremium ? isPremium(userId) : premium
        },
        userId: () => account.user,
        notify: (text, ok) => notes.push([text, ok]),
        reportError: () => {},
        clock: {
            now: () => clock,
            random: () => 0.5,
            sleep: async ms => {
                clock += ms
            },
        },
        autoTickMs: 0,
    })
    controllers.push(controller)
    const advance = (ms: number) => {
        clock += ms
    }
    return { controller, notes, calls, account, premiumChecks, advance }
}

describe('Premium ao trocar de conta', () => {
    for (const fails of [false, true])
        test(`a resposta atrasada da conta anterior não vale para a nova (${fails ? 'falha' : 'sucesso'})`, async () => {
            const first = Promise.withResolvers<boolean>()
            const settings: Partial<Settings> = {}
            const { controller, account } = setup({
                settings,
                isPremium: userId =>
                    userId === '1' ? first.promise : Promise.resolve(fails),
            })
            const pending = controller.checkPremium()
            account.user = '2'
            await controller.connected()
            expect(controller.getState().premium).toBe(fails)

            if (fails) first.reject(new Error('sem conexão'))
            else first.resolve(true)
            await pending
            expect(controller.getState().premium).toBe(fails)
            expect(settings.premiumCache?.userId).toBe('2')
        })
})

describe('controller', () => {
    test('sem conta logada não manda nada para o Discord', async () => {
        const { controller, calls } = setup({
            loggedOut: true,
            settings: { auto: true },
        })
        await controller.refresh()
        await controller.autoTick()
        expect(calls).toEqual([])
        expect(controller.getState().error).toContain('Entre na sua conta')
    })

    test('atualiza a lista com as missões disponíveis', async () => {
        const { controller } = setup({
            api: {
                fetchQuests: async () => ({
                    status: 200,
                    body: {
                        quests: [
                            raw('v', 'WATCH_VIDEO'),
                            raw('pc', 'PLAY_ON_DESKTOP'),
                        ],
                    },
                }),
            },
        })
        await controller.refresh()
        const state = controller.getState()
        expect(state.quests.map(q => q.id)).toEqual(['v'])
        expect(state.elsewhere).toBe(1)
        expect(state.account.blockedUntil).toBeNull()
    })

    test('guarda até quando as inscrições estão bloqueadas', async () => {
        const { controller } = setup({
            api: {
                fetchQuests: async () => ({
                    status: 200,
                    body: {
                        quests: [raw('v', 'WATCH_VIDEO')],
                        quest_enrollment_blocked_until: '2026-12-18T00:00:00Z',
                    },
                }),
            },
        })
        await controller.refresh()
        expect(controller.getState().quests).toEqual([])
        expect(controller.getState().account.blockedUntil).toBe(
            Date.parse('2026-12-18T00:00:00Z'),
        )
    })

    test('mostra erro quando o Discord não responde', async () => {
        const { controller } = setup({
            api: { fetchQuests: async () => ({ status: 500, body: {} }) },
        })
        await controller.refresh()
        expect(controller.getState().error).toContain('HTTP 500')
        expect(controller.getState().loading).toBe(false)
    })

    test('401 ao listar trava o automático até atualizar com sucesso', async () => {
        let reply: Reply = { status: 401, body: {} }
        const { controller, calls } = setup({
            settings: { auto: true },
            api: { fetchQuests: async () => reply },
        })
        await controller.refresh()
        expect(controller.getState().error).toContain('recusou')
        calls.length = 0
        await controller.autoTick()
        expect(calls).toEqual([])

        reply = list(raw('v', 'WATCH_VIDEO'))
        await controller.refresh()
        expect(controller.getState().error).toBeNull()
    })

    test('faz a missão e marca como concluída', async () => {
        const { controller, notes } = setup({
            api: { fetchQuests: async () => list(raw('v', 'WATCH_VIDEO')) },
        })
        await controller.refresh()
        await controller.start('v')
        expect(notes).toEqual([['Missão concluída: Missão v', true]])
        expect(controller.getState().lastResult).toEqual({
            name: 'Missão v',
            completed: true,
            reason: null,
        })
        expect(controller.getState().running).toBeNull()
    })

    test('não começa missão concluída nem duas ao mesmo tempo', async () => {
        const { controller, calls } = setup({
            api: {
                fetchQuests: async () =>
                    list(
                        raw('feita', 'WATCH_VIDEO', {
                            user_status: {
                                completed_at: '2026-12-16T00:00:00Z',
                            },
                        }),
                        raw('a', 'WATCH_VIDEO'),
                        raw('b', 'WATCH_VIDEO'),
                    ),
            },
        })
        await controller.refresh()
        calls.length = 0
        await controller.start('feita')
        expect(calls).toEqual([])

        const first = controller.start('a')
        await controller.start('b')
        await first
        expect(controller.getState().lastResult?.name).toBe('Missão a')
    })

    test('o automático faz só vídeos e só com Premium', async () => {
        const quests = list(
            raw('xbox', 'PLAY_ON_XBOX'),
            raw('v', 'WATCH_VIDEO'),
        )
        const premium = setup({
            settings: { auto: true },
            api: { fetchQuests: async () => quests },
        })
        await premium.controller.refresh()
        premium.calls.length = 0
        await premium.controller.autoTick()
        expect(premium.calls).toContain('videoProgress')
        expect(premium.controller.getState().quests.map(q => q.id)).toEqual([
            'v',
        ])

        const free = setup({
            premium: false,
            settings: { auto: true },
            api: { fetchQuests: async () => quests },
        })
        await free.controller.refresh()
        free.calls.length = 0
        await free.controller.autoTick()
        expect(free.calls).not.toContain('videoProgress')
    })

    test('troca de conta cancela a missão e limpa a lista', async () => {
        let release!: () => void
        const gate = new Promise<void>(resolve => {
            release = resolve
        })
        const { controller, account } = setup({
            api: {
                fetchQuests: async () => list(raw('v', 'WATCH_VIDEO')),
                videoProgress: async () => {
                    await gate
                    return { status: 200, body: {} }
                },
            },
        })
        await controller.refresh()
        const run = controller.start('v')
        account.user = '2'
        await controller.refresh()
        release()
        await run
        expect(controller.getState().lastResult?.reason).toBe(
            'Você cancelou a missão',
        )
    })

    test('resposta de uma conta antiga não aparece na conta nova', async () => {
        let release!: (reply: Reply) => void
        const { controller, account } = setup({
            api: {
                fetchQuests: () =>
                    new Promise<Reply>(resolve => {
                        release = resolve
                    }),
            },
        })
        const pending = controller.refresh()
        account.user = '2'
        release(list(raw('v', 'WATCH_VIDEO')))
        await pending
        expect(controller.getState().quests).toEqual([])
        expect(controller.getState().loading).toBe(false)
    })

    test('troca de conta durante um envio para a missão sem mandar mais nada', async () => {
        let release!: () => void
        let entered!: () => void
        const gate = new Promise<void>(resolve => {
            release = resolve
        })
        const inside = new Promise<void>(resolve => {
            entered = resolve
        })
        const { controller, account, calls } = setup({
            api: {
                fetchQuests: async () => list(raw('v', 'WATCH_VIDEO')),
                videoProgress: async () => {
                    entered()
                    await gate
                    return {
                        status: 200,
                        body: { progress: { WATCH_VIDEO: { value: 10 } } },
                    }
                },
            },
        })
        await controller.refresh()
        calls.length = 0
        const run = controller.start('v')
        await inside
        account.user = '2'
        release()
        await run
        expect(controller.getState().lastResult?.reason).toBe(
            'Você cancelou a missão',
        )
        expect(calls.filter(c => c === 'videoProgress').length).toBe(1)
    })

    test('troca de conta antes do primeiro envio não manda nada', async () => {
        const { controller, account, calls } = setup({
            api: { fetchQuests: async () => list(raw('v', 'WATCH_VIDEO')) },
        })
        await controller.refresh()
        calls.length = 0
        const run = controller.start('v')
        account.user = '2'
        await run
        expect(calls).not.toContain('videoProgress')
    })

    test('trocar de conta desliga o automático', async () => {
        const settings: Partial<Settings> = { auto: true, autoUser: '1' }
        const { controller, account, notes } = setup({ settings })
        await controller.refresh()
        expect(settings.auto).toBe(true)
        account.user = '2'
        await controller.refresh()
        expect(settings.auto).toBe(false)
        expect(notes.at(-1)).toEqual([AutoOffText, false])
    })

    test('sair da conta desliga o automático na hora', async () => {
        const settings: Partial<Settings> = { auto: true, autoUser: '1' }
        const { controller, account } = setup({ settings })
        await controller.refresh()
        account.user = undefined
        controller.loggedOut()
        expect(settings.auto).toBe(false)
    })

    test('conta ainda carregando ao abrir não desliga o automático', async () => {
        const settings: Partial<Settings> = { auto: true, autoUser: '1' }
        const { controller, account } = setup({ settings, loggedOut: true })
        await controller.refresh()
        controller.checkAccount()
        expect(settings.auto).toBe(true)
        account.user = '1'
        await controller.refresh()
        expect(settings.auto).toBe(true)
    })

    test('abrir com outra conta desliga o automático da conta anterior', async () => {
        const settings: Partial<Settings> = { auto: true, autoUser: '9' }
        const { controller, calls } = setup({ settings })
        await controller.autoTick()
        expect(settings.auto).toBe(false)
        expect(calls).not.toContain('videoProgress')
    })

    test('automático ligado antes desta versão fica com a conta atual', async () => {
        const settings: Partial<Settings> = { auto: true }
        const { controller } = setup({ settings })
        await controller.refresh()
        expect(settings).toMatchObject({ auto: true, autoUser: '1' })
    })

    test('ligar o automático guarda a conta', () => {
        const settings: Partial<Settings> = {}
        const { controller } = setup({ settings })
        controller.setAuto(true)
        expect(settings).toMatchObject({ auto: true, autoUser: '1' })
        controller.setAuto(false)
        expect(settings.auto).toBe(false)
    })

    test('três recusas de inscrição seguidas pausam o automático', async () => {
        const { controller, calls, advance } = setup({
            settings: { auto: true },
            api: {
                fetchQuests: async () =>
                    list(
                        raw('a', 'WATCH_VIDEO'),
                        raw('b', 'WATCH_VIDEO'),
                        raw('c', 'WATCH_VIDEO'),
                        raw('d', 'WATCH_VIDEO'),
                    ),
                enroll: async () => ({ status: 400, body: { code: 50035 } }),
            },
        })
        for (let i = 0; i < 4; i++) await controller.autoTick()
        expect(calls.filter(c => c === 'enroll')).toHaveLength(3)

        advance(6 * 60 * 60 * 1000 + 1)
        await controller.autoTick()
        expect(calls.filter(c => c === 'enroll')).toHaveLength(4)
    })

    test('falha passageira na inscrição não pausa o automático', async () => {
        const { controller, calls } = setup({
            settings: { auto: true },
            api: {
                fetchQuests: async () =>
                    list(
                        raw('a', 'WATCH_VIDEO'),
                        raw('b', 'WATCH_VIDEO'),
                        raw('c', 'WATCH_VIDEO'),
                        raw('d', 'WATCH_VIDEO'),
                    ),
                enroll: async () => ({ status: 503, body: {} }),
            },
        })
        for (let i = 0; i < 4; i++) await controller.autoTick()
        expect(calls.filter(c => c === 'enroll')).toHaveLength(4 * 3)
    })

    test('religar o automático tira a pausa', async () => {
        const settings: Partial<Settings> = { auto: true }
        const { controller, calls } = setup({
            settings,
            api: {
                fetchQuests: async () =>
                    list(
                        raw('a', 'WATCH_VIDEO'),
                        raw('b', 'WATCH_VIDEO'),
                        raw('c', 'WATCH_VIDEO'),
                        raw('d', 'WATCH_VIDEO'),
                    ),
                enroll: async () => ({ status: 400, body: {} }),
            },
        })
        for (let i = 0; i < 3; i++) await controller.autoTick()
        controller.setAuto(false)
        controller.setAuto(true)
        await controller.autoTick()
        expect(calls.filter(c => c === 'enroll')).toHaveLength(4)
    })

    test('recusa da conta antiga não conta na conta nova', async () => {
        const { controller, account, calls } = setup({
            settings: { auto: true },
            api: {
                fetchQuests: async () => list(raw('a', 'WATCH_VIDEO')),
                enroll: async () => {
                    account.user = '2'
                    controller.checkAccount()
                    return { status: 400, body: {} }
                },
            },
        })
        await controller.refresh()
        await controller.start('a')
        account.user = '2'
        await controller.refresh()
        controller.setAuto(true)
        calls.length = 0
        await controller.autoTick()
        expect(calls).toContain('enroll')
    })

    test('PC e console só aparecem com a opção experimental', async () => {
        const quests = list(raw('pc', 'PLAY_ON_DESKTOP'))
        const off = setup({ api: { fetchQuests: async () => quests } })
        await off.controller.refresh()
        expect(off.controller.getState().quests).toEqual([])
        expect(off.controller.getState().elsewhere).toBe(1)

        const on = setup({
            settings: { experimental: true },
            api: { fetchQuests: async () => quests },
        })
        await on.controller.refresh()
        expect(on.controller.getState().quests.map(q => q.kind)).toEqual([
            'desktop',
        ])
        await on.controller.start('pc')
        expect(on.calls).toContain('heartbeat')
        expect(on.controller.getState().lastResult?.completed).toBe(true)
    })

    test('desligar a opção experimental no meio impede começar missão de PC', async () => {
        const settings: Partial<Settings> = { experimental: true }
        const { controller, calls } = setup({
            settings,
            api: {
                fetchQuests: async () => list(raw('pc', 'PLAY_ON_DESKTOP')),
            },
        })
        await controller.refresh()
        settings.experimental = false
        calls.length = 0
        await controller.start('pc')
        expect(calls).not.toContain('heartbeat')
    })

    test('o automático faz PC só com a opção experimental', async () => {
        const quests = list(raw('pc', 'PLAY_ON_DESKTOP'))
        const on = setup({
            settings: { auto: true, experimental: true },
            api: { fetchQuests: async () => quests },
        })
        await on.controller.refresh()
        await on.controller.autoTick()
        expect(on.calls).toContain('heartbeat')
    })

    test('coleta automática resgata as concluídas com Premium', async () => {
        const done = { user_status: { completed_at: '2026-12-10T00:00:00Z' } }
        let claimed = false
        const { controller, calls, notes } = setup({
            settings: { autoClaim: true },
            api: {
                fetchQuests: async () =>
                    claimed
                        ? list(raw('v', 'WATCH_VIDEO'))
                        : list(
                              raw('feita', 'WATCH_VIDEO', done),
                              raw('v', 'WATCH_VIDEO'),
                          ),
                claimReward: async () => {
                    claimed = true
                    return {
                        status: 200,
                        body: { claimed_at: 'x', entitlements: [], errors: [] },
                    }
                },
            },
        })
        await controller.refresh()
        await controller.autoTick()
        expect(calls.filter(c => c === 'claimReward')).toHaveLength(1)
        expect(calls).not.toContain('videoProgress')
        expect(notes).toContainEqual([
            'Prêmio de Missão feita resgatado!',
            true,
        ])
    })

    test('coleta automática sem Premium ou desligada não resgata', async () => {
        const done = { user_status: { completed_at: '2026-12-10T00:00:00Z' } }
        const quests = async () => list(raw('feita', 'WATCH_VIDEO', done))
        const free = setup({
            premium: false,
            settings: { autoClaim: true },
            api: { fetchQuests: quests },
        })
        await free.controller.refresh()
        await free.controller.autoTick()
        expect(free.calls).not.toContain('claimReward')

        const off = setup({ api: { fetchQuests: quests } })
        await off.controller.refresh()
        await off.controller.autoTick()
        expect(off.calls).not.toContain('claimReward')
    })

    test('coleta automática pula prêmio que pede escolher plataforma', async () => {
        const done = {
            user_status: { completed_at: '2026-12-10T00:00:00Z' },
        }
        const quest = raw('feita', 'WATCH_VIDEO', done)
        quest.config.rewards_config = {
            ...quest.config.rewards_config,
            platforms: [1, 2],
        } as any
        const { controller, calls } = setup({
            settings: { autoClaim: true },
            api: { fetchQuests: async () => list(quest) },
        })
        await controller.refresh()
        await controller.autoTick()
        expect(calls).not.toContain('claimReward')
    })

    test('coleta automática não insiste quando o resgate falha', async () => {
        const done = { user_status: { completed_at: '2026-12-10T00:00:00Z' } }
        const { controller, calls } = setup({
            settings: { autoClaim: true },
            api: {
                fetchQuests: async () =>
                    list(raw('feita', 'WATCH_VIDEO', done)),
                claimReward: async () => ({
                    status: 400,
                    body: { captcha_key: ['captcha-required'] },
                }),
            },
        })
        await controller.refresh()
        await controller.autoTick()
        await controller.autoTick()
        expect(calls.filter(c => c === 'claimReward')).toHaveLength(1)
    })

    test('o automático emenda uma missão na outra e coleta cada prêmio', async () => {
        const { controller, calls, advance } = setup({
            settings: { auto: true, autoClaim: true },
            api: {
                fetchQuests: async () =>
                    list(
                        raw('a', 'WATCH_VIDEO'),
                        raw('b', 'WATCH_VIDEO'),
                        raw('c', 'WATCH_VIDEO'),
                    ),
            },
        })
        await controller.autoTick()
        expect(calls.filter(c => c === 'enroll')).toHaveLength(3)
        expect(calls.filter(c => c === 'claimReward')).toHaveLength(3)
        expect(controller.getState().quests).toEqual([])

        advance(11 * 60_000)
        await controller.autoTick()
        expect(calls.filter(c => c === 'enroll')).toHaveLength(3)
        expect(calls.filter(c => c === 'claimReward')).toHaveLength(3)
    })

    test('fechar o captcha pausa a coleta automática por uma hora', async () => {
        const done = { user_status: { completed_at: '2026-12-10T00:00:00Z' } }
        const { controller, calls, advance } = setup({
            settings: { autoClaim: true },
            api: {
                fetchQuests: async () =>
                    list(
                        raw('a', 'WATCH_VIDEO', done),
                        raw('b', 'WATCH_VIDEO', done),
                    ),
                claimReward: async () => ({
                    status: 0,
                    body: { captcha_unfinished: true },
                }),
            },
        })
        const claims = () => calls.filter(c => c === 'claimReward').length
        await controller.autoTick()
        await controller.autoTick()
        expect(claims()).toBe(1)
        advance(60 * 60_000)
        await controller.autoTick()
        expect(claims()).toBe(2)
    })

    test('limite do Discord na coleta espera o tempo pedido', async () => {
        const done = { user_status: { completed_at: '2026-12-10T00:00:00Z' } }
        let limited = true
        const { controller, calls, advance } = setup({
            settings: { autoClaim: true },
            api: {
                fetchQuests: async () => list(raw('a', 'WATCH_VIDEO', done)),
                claimReward: async () =>
                    limited
                        ? { status: 429, body: { retry_after: 90 } }
                        : { status: 200, body: { claimed_at: 'x' } },
            },
        })
        const claims = () => calls.filter(c => c === 'claimReward').length
        await controller.autoTick()
        limited = false
        advance(60_000)
        await controller.autoTick()
        expect(claims()).toBe(1)
        advance(31_000)
        await controller.autoTick()
        expect(claims()).toBe(2)
        expect(controller.getState().quests).toEqual([])
    })

    test('trocar de conta desliga a coleta automática', async () => {
        const settings: Partial<Settings> = { autoClaim: true, autoUser: '1' }
        const { controller, account } = setup({ settings })
        await controller.refresh()
        account.user = '2'
        await controller.refresh()
        expect(settings.autoClaim).toBe(false)
    })

    test('ligar a coleta automática guarda a conta', () => {
        const settings: Partial<Settings> = {}
        const { controller } = setup({ settings })
        controller.setAutoClaim(true)
        expect(settings).toMatchObject({ autoClaim: true, autoUser: '1' })
    })

    test('não roda dois ciclos automáticos ao mesmo tempo', async () => {
        const { controller, premiumChecks } = setup({
            settings: { auto: true },
            api: { fetchQuests: async () => list() },
        })
        await Promise.all([controller.autoTick(), controller.autoTick()])
        expect(premiumChecks.count).toBe(1)
    })

    test('desligar o plugin cancela a missão em andamento', async () => {
        let release!: () => void
        const gate = new Promise<void>(resolve => {
            release = resolve
        })
        const { controller, notes } = setup({
            api: {
                fetchQuests: async () => list(raw('v', 'WATCH_VIDEO')),
                videoProgress: async () => {
                    await gate
                    return { status: 200, body: {} }
                },
            },
        })
        await controller.refresh()
        const run = controller.start('v')
        controller.dispose()
        release()
        await run
        expect(notes).toEqual([])
    })
})

describe('coletar prêmio', () => {
    const done = { user_status: { completed_at: '2026-12-10T00:00:00Z' } }
    const codeQuest = () => {
        const quest = raw('c', 'WATCH_VIDEO', done)
        quest.config.rewards_config = { rewards: [{ type: 1 }] } as any
        return quest
    }

    test('resgata a concluída, tira da lista e avisa', async () => {
        let claimed = false
        const { controller, calls, notes } = setup({
            api: {
                fetchQuests: async () =>
                    list(...(claimed ? [] : [raw('1', 'WATCH_VIDEO', done)])),
                claimReward: async () => {
                    claimed = true
                    return {
                        status: 200,
                        body: { claimed_at: 'x', errors: [] },
                    }
                },
            },
        })
        await controller.refresh()
        const result = await controller.claim('1', 0)
        expect(result).toEqual({ ok: true, code: null })
        expect(calls).toContain('claimReward')
        expect(controller.getState().quests).toEqual([])
        expect(notes.at(-1)).toEqual(['Prêmio de Missão 1 resgatado!', true])
    })

    test('prêmio em código mostra o código', async () => {
        const { controller } = setup({
            api: { fetchQuests: async () => list(codeQuest()) },
        })
        await controller.refresh()
        expect(await controller.claim('c', 0)).toEqual({
            ok: true,
            code: 'ABCD-1234',
        })
    })

    test('não resgata missão que ainda não foi concluída', async () => {
        const { controller, calls } = setup({
            api: { fetchQuests: async () => list(raw('1', 'WATCH_VIDEO')) },
        })
        await controller.refresh()
        const result = await controller.claim('1', 0)
        expect(result.ok).toBe(false)
        expect(calls).not.toContain('claimReward')
    })

    test('captcha pede para resgatar no Discord', async () => {
        const { controller } = setup({
            api: {
                fetchQuests: async () => list(raw('1', 'WATCH_VIDEO', done)),
                claimReward: async () => ({
                    status: 400,
                    body: { captcha_key: ['captcha-required'] },
                }),
            },
        })
        await controller.refresh()
        expect(await controller.claim('1', 0)).toEqual({
            ok: false,
            message:
                'O Discord pediu uma verificação. Resgate este prêmio em Missões, no Discord.',
            pauseMs: 60 * 60 * 1000,
        })
    })

    test('erros devolvidos pelo Discord contam como falha', async () => {
        const { controller } = setup({
            api: {
                fetchQuests: async () => list(raw('1', 'WATCH_VIDEO', done)),
                claimReward: async () => ({
                    status: 200,
                    body: { errors: [{ message: 'Sem estoque' }] },
                }),
            },
        })
        await controller.refresh()
        expect(await controller.claim('1', 0)).toEqual({
            ok: false,
            message: 'Não deu para resgatar: Sem estoque',
        })
    })

    test('a conta mudou antes de resgatar não mexe na outra conta', async () => {
        const { controller, calls, account } = setup({
            api: {
                fetchQuests: async () => list(raw('1', 'WATCH_VIDEO', done)),
            },
        })
        await controller.refresh()
        account.user = '2'
        expect((await controller.claim('1', 0)).ok).toBe(false)
        expect(calls).not.toContain('claimReward')
    })
})

describe('conexão e novas tentativas', () => {
    const lists = (calls: string[]) =>
        calls.filter(call => call === 'fetchQuests').length

    test('carrega as missões quando a conta aparece depois', async () => {
        const { controller, calls, account } = setup({ loggedOut: true })
        await controller.refresh()
        expect(lists(calls)).toBe(0)
        account.user = '1'
        await controller.connected()
        expect(lists(calls)).toBe(1)
        await controller.connected()
        expect(lists(calls)).toBe(1)
    })

    test('respeita o tempo de espera que o Discord pede', async () => {
        const { controller, calls, advance } = setup({
            settings: { auto: true, autoUser: '1' },
            api: {
                fetchQuests: async () => ({
                    status: 429,
                    body: { retry_after: 900 },
                }),
            },
        })
        await controller.autoTick()
        advance(10 * 60_000)
        await controller.autoTick()
        expect(lists(calls)).toBe(1)
        advance(5 * 60_000)
        await controller.autoTick()
        expect(lists(calls)).toBe(2)
    })
})

describe('modo automático volta sozinho', () => {
    const quests = async () => list(raw('v', 'WATCH_VIDEO'))

    test('sem internet ao aceitar, tenta de novo em poucos minutos', async () => {
        let online = false
        const { controller, advance } = setup({
            settings: { auto: true },
            api: {
                fetchQuests: quests,
                enroll: async () =>
                    online
                        ? { status: 200, body: {} }
                        : { status: 0, body: { message: 'sem rede' } },
            },
        })
        await controller.autoTick()
        expect(controller.getState().lastResult?.completed).toBe(false)
        online = true
        advance(3 * 60_000)
        await controller.autoTick()
        expect(controller.getState().lastResult?.completed).toBe(true)
    })

    test('voltar ao app tenta na hora o que falhou por conexão', async () => {
        let online = false
        const { controller } = setup({
            settings: { auto: true },
            api: {
                fetchQuests: quests,
                enroll: async () => ({ status: online ? 200 : 0, body: {} }),
            },
        })
        await controller.autoTick()
        online = true
        await controller.resumed()
        expect(controller.getState().lastResult?.completed).toBe(true)
    })

    test('401 antes de conectar não trava depois que a conta conecta', async () => {
        let ready = false
        const { controller } = setup({
            settings: { auto: true },
            api: {
                fetchQuests: async () =>
                    ready ? quests() : { status: 401, body: {} },
            },
        })
        await controller.refresh()
        ready = true
        await controller.connected()
        await controller.autoTick()
        expect(controller.getState().lastResult?.completed).toBe(true)
    })

    test('desligar e ligar de novo libera a missão que estava esperando', async () => {
        let refuse = true
        const { controller } = setup({
            settings: { auto: true },
            api: {
                fetchQuests: quests,
                videoProgress: async (_quest, value: number) =>
                    refuse
                        ? { status: 400, body: {} }
                        : {
                              status: 200,
                              body: {
                                  progress: { WATCH_VIDEO: { value } },
                                  completed_at: value >= 30 ? 'x' : null,
                              },
                          },
            },
        })
        await controller.autoTick()
        refuse = false
        await controller.resumed()
        expect(controller.getState().lastResult?.completed).toBe(false)
        controller.setAuto(false)
        controller.setAuto(true)
        await controller.autoTick()
        expect(controller.getState().lastResult?.completed).toBe(true)
    })

    test('conta por que está esperando', async () => {
        const { controller } = setup({
            settings: { auto: true },
            api: {
                fetchQuests: quests,
                enroll: async () => ({ status: 400, body: {} }),
            },
        })
        await controller.autoTick()
        expect(controller.getState().waiting).toMatchObject({
            v: now + 24 * 60 * 60 * 1000,
        })
    })
})
