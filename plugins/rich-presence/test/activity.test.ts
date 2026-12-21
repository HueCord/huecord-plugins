import { describe, expect, test } from 'bun:test'
import {
    appIdOf,
    buildActivity,
    DefaultSettings,
    FallbackAppId,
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
            application_id: FallbackAppId,
            flags: 1,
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

    test('sem Application ID usa o ID padrão e ainda manda links e botões', () => {
        const activity = buildActivity(
            base({
                largeImage: 'https://i.imgur.com/a.png',
                smallImage: 'logo',
                buttons: [{ label: 'Site', url: 'https://huecord.github.io' }],
            }),
            0,
            { 'https://i.imgur.com/a.png': 'mp:external/xyz' },
        )
        expect(activity?.application_id).toBe(FallbackAppId)
        expect(activity?.flags).toBe(1)
        expect(activity?.assets).toEqual({ large_image: 'mp:external/xyz' })
        expect(activity?.buttons).toEqual(['Site'])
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

    test('nome de imagem só vale com o Application ID do aplicativo', () => {
        const settings = base({ largeImage: 'logo', largeText: 'Logo' })
        expect(buildActivity(settings, 0, {})?.assets).toBeUndefined()
        expect(
            buildActivity({ ...settings, appId: '1234567890123456789' }, 0, {})
                ?.assets,
        ).toEqual({ large_image: 'logo', large_text: 'Logo' })
    })

    test('imagens por mp: e link já resolvido', () => {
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

    test('link do CDN do Discord vira chave mp: direto', () => {
        const activity = buildActivity(
            base({
                largeImage:
                    'https://cdn.discordapp.com/avatars/1/abc.png?size=512',
                smallImage: 'https://media.discordapp.net/icons/2/def.png',
            }),
            0,
            {},
        )
        expect(activity?.assets).toEqual({
            large_image: 'mp:avatars/1/abc.png?size=512',
            small_image: 'mp:icons/2/def.png',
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
    test('só links de fora do Discord, sem repetir, com ou sem Application ID', () => {
        const settings = base({
            largeImage: ' https://a.com/x.png ',
            smallImage: 'https://a.com/x.png',
        })
        expect(imagesToResolve(settings)).toEqual(['https://a.com/x.png'])
        expect(
            imagesToResolve({ ...settings, appId: '1234567890123456789' }),
        ).toEqual(['https://a.com/x.png'])
        expect(imagesToResolve(base({ largeImage: 'logo' }))).toEqual([])
        expect(
            imagesToResolve(
                base({
                    largeImage: 'https://cdn.discordapp.com/avatars/1/a.png',
                }),
            ),
        ).toEqual([])
    })

    test('link longo demais o Discord não aceita', () =>
        expect(
            imagesToResolve(
                base({ largeImage: `https://a.com/${'x'.repeat(260)}.png` }),
            ),
        ).toEqual([]))
})

describe('appIdOf', () => {
    test('usa o Application ID válido ou o padrão', () => {
        expect(appIdOf(base({ appId: ' 1234567890123456789 ' }))).toBe(
            '1234567890123456789',
        )
        expect(appIdOf(base({ appId: 'abc' }))).toBe(FallbackAppId)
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
