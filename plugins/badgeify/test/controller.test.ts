import { describe, expect, test } from 'bun:test'
import { createController } from '../controller'
import { usedHours } from '../plan'
import type { Settings } from '../controller'
import type { Reply } from '../discord'
import type { ScienceEvent } from '../events'

const HourMs = 3_600_000

const catalog = Array.from({ length: 200 }, (_, index) => ({
    id: String(index + 1),
    name: `Jogo ${index + 1}`,
    exe: 'jogo.exe',
}))

function setup({
    science = () => ({ status: 204, body: null }),
    house = { status: 204, body: null },
    settings = { accounts: {} },
}: {
    science?: (call: number, control: { user: string | undefined }) => Reply
    house?: Reply
    settings?: Settings
} = {}) {
    const control = { user: 'me' as string | undefined }
    const batches: ScienceEvent[][] = []
    const notes: string[] = []
    const timers: { run: () => void; at: number }[] = []
    let clock = 1_800_000_000_000
    let saved = settings
    let calls = 0
    const controller = createController({
        api: {
            me: async () => ({
                status: 200,
                body: { analytics_token: 'a', public_flags: 64 },
            }),
            badges: async () => ({
                status: 200,
                body: { badges: [{ badge_id: 21, info_label: '10 jogos' }] },
            }),
            joinHouse: async () => house,
            science: async (_launch, _token, events) => {
                const reply = science(++calls, control)
                if (reply.status === 204) batches.push(events)
                return reply
            },
        },
        catalog: async () => catalog,
        settings: () => saved,
        save: next => {
            saved = next
        },
        userId: () => control.user,
        uuid: () => 'uuid',
        now: () => clock,
        sleep: async ms => {
            clock += ms
        },
        later: (run, ms) => {
            const timer = { run, at: clock + ms }
            timers.push(timer)
            return () => {
                const index = timers.indexOf(timer)
                if (index >= 0) timers.splice(index, 1)
            }
        },
        notify: text => void notes.push(text),
    })
    const settle = () => new Promise(resolve => setTimeout(resolve, 5))
    return {
        controller,
        control,
        batches,
        notes,
        timers,
        settle,
        calls: () => calls,
        account: () => saved.accounts.me!,
        now: () => clock,
        async runTimer() {
            const timer = timers.shift()!
            clock = Math.max(clock, timer.at)
            timer.run()
            await settle()
        },
    }
}

const games = (batches: ScienceEvent[][]) =>
    batches
        .flat()
        .filter(event => event.type === 'launch_game')
        .map(event => event.properties.game_id)

describe('envio', () => {
    test('manda em lotes de 50, sem repetir jogo, e termina', async () => {
        const h = setup()
        h.controller.start({ games: 90, hours: 0 })
        await h.settle()
        expect(h.batches.map(batch => batch.length / 3)).toEqual([50, 40])
        expect(new Set(games(h.batches)).size).toBe(90)
        expect(h.account().queue).toBeNull()
        expect(h.controller.getState().running).toBeNull()
        expect(h.notes).toHaveLength(1)
    })

    test('nunca passa de 20 horas em 24 horas e continua sozinho', async () => {
        const h = setup()
        h.controller.start({ games: 0, hours: 50 })
        await h.settle()
        expect(h.account().queue?.hours).toBe(30)
        expect(usedHours(h.account().ledger, h.now())).toBe(20)
        expect(h.timers).toHaveLength(1)
        for (let i = 0; i < 12 && h.timers.length; i++) {
            await h.runTimer()
            expect(usedHours(h.account().ledger, h.now())).toBeLessThanOrEqual(
                20,
            )
        }
        expect(h.account().queue).toBeNull()
    })

    test('guarda o que já foi enviado quando o Discord recusa', async () => {
        const h = setup({
            science: call => ({ status: call === 1 ? 204 : 403, body: null }),
        })
        h.controller.start({ games: 80, hours: 0 })
        await h.settle()
        expect(h.account().queue).toMatchObject({ games: 30, paused: true })
        expect(h.account().used).toHaveLength(50)
        expect(h.timers).toHaveLength(0)
    })

    test('para depois de 3 erros e tenta mais tarde', async () => {
        const h = setup({ science: () => ({ status: 500, body: null }) })
        h.controller.start({ games: 10, hours: 0 })
        await h.settle()
        expect(h.calls()).toBe(3)
        expect(h.account().queue).toMatchObject({ games: 10, paused: false })
        expect(h.account().ledger).toEqual([])
        expect(h.timers).toHaveLength(1)
    })

    test('espera e repete o mesmo lote quando recebe limite', async () => {
        const h = setup({
            science: call => ({ status: call === 1 ? 429 : 204, body: null }),
        })
        h.controller.start({ games: 10, hours: 0 })
        await h.settle()
        expect(h.calls()).toBe(2)
        expect(games(h.batches)).toHaveLength(10)
    })

    test('troca de conta no meio interrompe o envio', async () => {
        const h = setup({
            science: (_call, control) => {
                control.user = 'other'
                return { status: 204, body: null }
            },
        })
        h.controller.start({ games: 90, hours: 0 })
        await h.settle()
        expect(h.calls()).toBe(1)
        expect(h.account().queue?.games).toBe(40)
    })

    test('pausar segura a fila e continuar retoma', async () => {
        const h = setup()
        h.controller.start({ games: 0, hours: 50 })
        await h.settle()
        h.controller.pause()
        expect(h.timers).toHaveLength(0)
        h.controller.resume()
        await h.settle()
        expect(h.account().queue?.hours).toBe(30)
        h.controller.unpause()
        await h.settle()
        expect(h.timers).toHaveLength(1)
        h.controller.cancel()
        expect(h.account().queue).toBeNull()
        expect(h.timers).toHaveLength(0)
    })

    test('continuar logo depois de pausar não perde o envio', async () => {
        const h = setup()
        h.controller.start({ games: 90, hours: 0 })
        h.controller.pause()
        h.controller.unpause()
        await h.settle()
        expect(h.account().queue).toBeNull()
        expect(new Set(games(h.batches)).size).toBe(90)
    })

    test('não começa dois envios juntos', async () => {
        const h = setup()
        h.controller.start({ games: 0, hours: 50 })
        h.controller.start({ games: 5, hours: 0 })
        await h.settle()
        expect(h.notes).toEqual(['Já tem um envio em andamento.'])
    })
})

describe('perfil', () => {
    test('carrega as badges e calcula o que falta', async () => {
        const h = setup()
        await h.controller.refresh()
        expect(h.controller.getState().profile).toEqual({
            games: 10,
            hours: 0,
            house: 1,
        })
        expect(h.controller.missing({ games: 40, hours: 5 })).toEqual({
            games: 30,
            hours: 5,
        })
    })

    test('troca a casa só quando o Discord aceita', async () => {
        const ok = setup()
        await ok.controller.refresh()
        await ok.controller.joinHouse(3)
        expect(ok.controller.getState().profile?.house).toBe(3)

        const denied = setup({ house: { status: 400, body: null } })
        await denied.controller.refresh()
        await denied.controller.joinHouse(3)
        expect(denied.controller.getState().profile?.house).toBe(1)
    })
})

test('o que falta não conta de novo os jogos usados para somar horas', async () => {
    const h = setup()
    h.controller.start({ games: 0, hours: 4 })
    await h.settle()
    expect(h.account().ledger.at(-1)).toMatchObject({ hours: 4, games: 2 })
    expect(h.now()).toBeGreaterThan(HourMs)
})
