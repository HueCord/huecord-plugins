import { describe, expect, test } from 'bun:test'
import {
    buildActivity,
    DefaultSettings,
    imagesToResolve,
    isAppId,
} from '../activity'
import type { Settings } from '../activity'

const base = (change: Partial<Settings> = {}): Settings => ({
    ...DefaultSettings,
    enabled: true,
    name: 'HueCord',
    ...change,
})

describe('buildActivity', () => {
    test('desligado ou sem nome não mostra nada', () => {
        expect(buildActivity(base({ enabled: false }), 0, {})).toBeNull()
        expect(buildActivity(base({ name: '   ' }), 0, {})).toBeNull()
    })

    test('monta o básico com o texto limpo', () => {
        expect(
            buildActivity(
                base({
                    name: '  HueCord ',
                    details: ' Jogando ',
                    state: '',
                    timer: 'none',
                }),
                0,
                {},
            ),
        ).toEqual({
            name: 'HueCord',
            type: 0,
            details: 'Jogando',
        })
    })

    test('corta textos longos no limite do Discord', () => {
        const activity = buildActivity(
            base({ name: 'a'.repeat(300), state: 'b'.repeat(300) }),
            0,
            {},
        )
        expect(activity?.name).toHaveLength(128)
        expect(activity?.state).toHaveLength(128)
    })

    test('usa o tipo e o tempo desde que ligou', () => {
        const activity = buildActivity(
            base({ type: 2, timer: 'open' }),
            1_000,
            {},
        )
        expect(activity?.type).toBe(2)
        expect(activity?.timestamps).toEqual({ start: 1_000 })
    })

    test('sem Application ID não manda ID falso, imagens nem botões', () => {
        const activity = buildActivity(
            base({
                largeImage: 'logo',
                buttons: [{ label: 'Site', url: 'https://huecord.github.io' }],
            }),
            0,
            {},
        )
        expect(activity).not.toHaveProperty('application_id')
        expect(activity).not.toHaveProperty('buttons')
        expect(activity).not.toHaveProperty('metadata')
        expect(activity).not.toHaveProperty('assets')
        expect(activity).not.toHaveProperty('flags')
    })

    test('botões só com nome e link http válidos, no máximo dois', () => {
        const activity = buildActivity(
            base({
                appId: '1234567890123456789',
                buttons: [
                    { label: ' Site ', url: 'https://huecord.github.io' },
                    { label: 'Ruim', url: 'javascript:alert(1)' },
                    { label: '', url: 'https://a.com' },
                    { label: 'Três', url: 'http://b.com' },
                ],
            }),
            0,
            {},
        )
        expect(activity?.buttons).toEqual(['Site', 'Três'])
        expect(activity?.metadata).toEqual({
            button_urls: ['https://huecord.github.io', 'http://b.com'],
        })
    })

    test('imagens precisam de um Application ID', () => {
        const activity = buildActivity(
            base({ largeImage: 'logo', largeText: 'Logo' }),
            0,
            {},
        )
        expect(activity?.assets).toBeUndefined()
    })

    test('imagens por nome, mp: e link já resolvido', () => {
        const activity = buildActivity(
            base({
                appId: '1234567890123456789',
                largeImage: 'https://i.imgur.com/a.png',
                largeText: ' Grande ',
                smallImage: 'mp:external/abc',
                smallText: 'Pequena',
            }),
            0,
            { 'https://i.imgur.com/a.png': 'mp:external/xyz' },
        )
        expect(activity?.application_id).toBe('1234567890123456789')
        expect(activity?.assets).toEqual({
            large_image: 'mp:external/xyz',
            large_text: 'Grande',
            small_image: 'mp:external/abc',
            small_text: 'Pequena',
        })
    })

    test('link ainda não resolvido fica de fora', () => {
        const activity = buildActivity(
            base({
                appId: '1234567890123456789',
                largeImage: 'https://i.imgur.com/a.png',
                smallImage: 'icone',
            }),
            0,
            {},
        )
        expect(activity?.assets).toEqual({ small_image: 'icone' })
    })
})

describe('imagesToResolve', () => {
    test('só links, sem repetir, e só com Application ID', () => {
        const settings = base({
            appId: '1234567890123456789',
            largeImage: ' https://a.com/x.png ',
            smallImage: 'https://a.com/x.png',
        })
        expect(imagesToResolve(settings)).toEqual(['https://a.com/x.png'])
        expect(imagesToResolve({ ...settings, appId: '' })).toEqual([])
        expect(
            imagesToResolve(
                base({ appId: '1234567890123456789', largeImage: 'logo' }),
            ),
        ).toEqual([])
    })
})

describe('isAppId', () => {
    test('aceita só números com tamanho de ID', () => {
        expect(isAppId('1234567890123456789')).toBe(true)
        expect(isAppId(' 1234567890123456789 ')).toBe(true)
        expect(isAppId('123')).toBe(false)
        expect(isAppId('abc1234567890123456')).toBe(false)
    })
})
