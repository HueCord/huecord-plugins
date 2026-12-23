import { describe, expect, test } from 'bun:test'
import { DefaultSettings } from '../activity'
import { createPresence, RetryDelays } from '../presence'
import type { Activity, Settings } from '../activity'
import type { ResolvedImage } from '../assets'

function setup(
    change: Partial<Settings>,
    resolve: (value: unknown) => Promise<ResolvedImage>,
) {
    const settings: Settings = {
        ...DefaultSettings,
        enabled: true,
        name: 'HueCord',
        ...change,
    }
    const sent: (Activity | null)[] = []
    const timers: { ms: number; run: () => void }[] = []
    let time = 0
    const presence = createPresence({
        settings: () => settings,
        resolve,
        send: activity => void sent.push(activity),
        now: () => time,
        later: (run, ms) => {
            const timer = { ms, run }
            timers.push(timer)
            return () => {
                const index = timers.indexOf(timer)
                if (index >= 0) timers.splice(index, 1)
            }
        },
    })
    return {
        presence,
        sent,
        settings,
        timers,
        setTime: (value: number) => {
            time = value
        },
        fire: async () => {
            timers.shift()!.run()
            await Bun.sleep(0)
        },
    }
}

describe('createPresence', () => {
    test('manda as duas imagens e publica o resultado', async () => {
        const { presence, sent } = setup(
            { largeImage: 'a', smallImage: 'b' },
            async value => ({ key: `mp:${value}` }),
        )
        await presence.apply()
        expect(sent.at(-1)?.assets).toEqual({
            large_image: 'mp:a',
            small_image: 'mp:b',
        })
        expect(presence.images()).toEqual({
            large: { key: 'mp:a' },
            small: { key: 'mp:b' },
        })
    })

    test('uma imagem com falha não some com a outra e tenta de novo', async () => {
        let fail = true
        const { presence, sent, timers, fire } = setup(
            { largeImage: 'a', smallImage: 'b' },
            async value =>
                value === 'b' && fail
                    ? { problem: 'failed' }
                    : { key: `mp:${value}` },
        )
        await presence.apply()
        expect(sent.at(-1)?.assets).toEqual({ large_image: 'mp:a' })
        expect(timers.map(({ ms }) => ms)).toEqual([RetryDelays[0]!])
        fail = false
        await fire()
        expect(sent.at(-1)?.assets?.small_image).toBe('mp:b')
        expect(timers).toHaveLength(0)
    })

    test('para de tentar depois do limite', async () => {
        const { presence, timers, fire } = setup(
            { largeImage: 'a' },
            async () => ({ problem: 'failed' }),
        )
        await presence.apply()
        for (const delay of RetryDelays) {
            expect(timers.map(({ ms }) => ms)).toEqual([delay])
            await fire()
        }
        expect(timers).toHaveLength(0)
    })

    test('link sem imagem não fica repetindo pedido', async () => {
        const { presence, timers } = setup({ largeImage: 'a' }, async () => ({
            problem: 'no-image',
        }))
        await presence.apply()
        expect(timers).toHaveLength(0)
    })

    test('renova a imagem do chat quando a assinatura vence', async () => {
        const { presence, timers } = setup({ largeImage: 'a' }, async () => ({
            key: 'mp:a',
            expiresAt: 5000,
        }))
        await presence.apply()
        expect(timers.map(({ ms }) => ms)).toEqual([5000])
    })

    test('resposta atrasada não passa por cima da mudança nova', async () => {
        const waiting: ((image: ResolvedImage) => void)[] = []
        const { presence, sent, settings } = setup(
            { largeImage: 'velha' },
            value =>
                value
                    ? new Promise(resolve => waiting.push(resolve))
                    : Promise.resolve({}),
        )
        const old = presence.apply()
        settings.largeImage = 'nova'
        const fresh = presence.apply()
        waiting[1]!({ key: 'mp:nova' })
        await fresh
        waiting[0]!({ key: 'mp:velha' })
        await old
        expect(sent).toHaveLength(1)
        expect(sent[0]?.assets?.large_image).toBe('mp:nova')
    })

    test('desligado limpa na hora, sem pedir imagem', async () => {
        let asked = 0
        const { presence, sent } = setup(
            { enabled: false, largeImage: 'a' },
            async () => {
                asked++
                return {}
            },
        )
        await presence.apply()
        expect(sent).toEqual([null])
        expect(asked).toBe(0)
    })

    test('com a tela aberta, a prévia mostra a imagem mesmo desligado', async () => {
        const { presence, sent, timers } = setup(
            { enabled: false, largeImage: 'a', smallImage: 'b' },
            async value => ({ key: `mp:${value}` }),
        )
        await presence.apply()
        const close = presence.subscribe(() => {})
        await Bun.sleep(0)
        expect(presence.images()).toEqual({
            large: { key: 'mp:a' },
            small: { key: 'mp:b' },
        })
        expect(sent.every(activity => activity === null)).toBe(true)
        close()
        await presence.apply()
        expect(presence.images()).toEqual({ large: {}, small: {} })
        expect(timers).toHaveLength(0)
    })

    test('desligado com a tela aberta, trocar a imagem atualiza a prévia', async () => {
        const { presence, sent, settings } = setup(
            { enabled: false, largeImage: 'a' },
            async value => (value ? { key: `mp:${value}` } : {}),
        )
        presence.subscribe(() => {})
        settings.largeImage = 'nova'
        await presence.apply()
        expect(presence.images().large).toEqual({ key: 'mp:nova' })
        expect(sent.every(activity => activity === null)).toBe(true)
    })

    test('o tempo conta desde que ligou', async () => {
        const { presence, sent, settings, setTime } = setup(
            {},
            async () => ({}),
        )
        setTime(100)
        await presence.apply()
        setTime(200)
        await presence.apply()
        expect(sent.map(item => item?.timestamps?.start)).toEqual([100, 100])
        settings.enabled = false
        await presence.apply()
        settings.enabled = true
        await presence.apply()
        expect(sent.at(-1)?.timestamps?.start).toBe(200)
    })

    test('parar cancela tudo e tira a atividade', async () => {
        const { presence, sent, timers } = setup(
            { largeImage: 'a' },
            async () => ({ problem: 'failed' }),
        )
        await presence.apply()
        presence.stop()
        expect(timers).toHaveLength(0)
        expect(sent.at(-1)).toBeNull()
    })
})
