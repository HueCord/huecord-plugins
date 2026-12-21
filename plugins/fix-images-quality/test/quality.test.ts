import { describe, expect, test } from 'bun:test'
import {
    canUseOriginal,
    DefaultSettings,
    isProxiedMedia,
    toOriginalQuality,
} from '../quality'

const attachment =
    'https://media.discordapp.net/attachments/1/2/foto.png?ex=aa&is=bb&hm=cc'

describe('isProxiedMedia', () => {
    test('anexo no proxy de mídia', () =>
        expect(isProxiedMedia(attachment)).toBe(true))

    test('anexo efêmero no proxy de mídia', () =>
        expect(
            isProxiedMedia(
                'https://media.discordapp.net/ephemeral-attachments/1/2/a.jpg',
            ),
        ).toBe(true))

    test('imagem externa de embed', () =>
        expect(
            isProxiedMedia(
                'https://images-ext-1.discordapp.net/external/abc/https/site.com/a.jpg',
            ),
        ).toBe(true))

    test('avatar não é mexido', () =>
        expect(
            isProxiedMedia('https://cdn.discordapp.com/avatars/1/abc.webp'),
        ).toBe(false))

    test('emoji não é mexido', () =>
        expect(
            isProxiedMedia('https://cdn.discordapp.com/emojis/1.webp?size=48'),
        ).toBe(false))

    test('figurinha não é mexida', () =>
        expect(
            isProxiedMedia('https://media.discordapp.net/stickers/1.png'),
        ).toBe(false))

    test('domínio parecido não engana', () =>
        expect(
            isProxiedMedia(
                'https://media.discordapp.net.evil.com/attachments/1/2/a.png',
            ),
        ).toBe(false))

    test('valor que não é texto', () =>
        expect(isProxiedMedia(undefined as unknown as string)).toBe(false))
})

describe('toOriginalQuality', () => {
    const lossless = { lossless: true }
    const plain = { lossless: false }

    test('remove largura e altura e mantém a assinatura', () =>
        expect(
            toOriginalQuality(`${attachment}&width=400&height=300`, plain),
        ).toBe(attachment))

    test('mantém o formato pedido para não quebrar animação', () =>
        expect(
            toOriginalQuality(
                `${attachment}&format=png&width=200&height=100`,
                plain,
            ),
        ).toBe(`${attachment}&format=png`))

    test('pede qualidade sem perdas', () =>
        expect(
            toOriginalQuality(`${attachment}&width=400&height=300`, lossless),
        ).toBe(`${attachment}&quality=lossless`))

    test('troca a qualidade que já existia', () =>
        expect(
            toOriginalQuality(`${attachment}&quality=low&width=10`, lossless),
        ).toBe(`${attachment}&quality=lossless`))

    test('link sem parâmetros ganha só a qualidade', () =>
        expect(
            toOriginalQuality(
                'https://media.discordapp.net/attachments/1/2/a.png',
                lossless,
            ),
        ).toBe(
            'https://media.discordapp.net/attachments/1/2/a.png?quality=lossless',
        ))

    test('link sem parâmetros fica igual sem a qualidade', () =>
        expect(
            toOriginalQuality(
                'https://media.discordapp.net/attachments/1/2/a.png',
                plain,
            ),
        ).toBe('https://media.discordapp.net/attachments/1/2/a.png'))

    test('só largura e altura deixa o link sem interrogação', () =>
        expect(
            toOriginalQuality(
                'https://media.discordapp.net/attachments/1/2/a.png?width=5&height=5',
                plain,
            ),
        ).toBe('https://media.discordapp.net/attachments/1/2/a.png'))

    test('mantém o que vem depois do #', () =>
        expect(
            toOriginalQuality(
                'https://images-ext-1.discordapp.net/external/x/a.png?width=5#top',
                plain,
            ),
        ).toBe('https://images-ext-1.discordapp.net/external/x/a.png#top'))

    test('não confunde parâmetros com nome parecido', () =>
        expect(
            toOriginalQuality(
                'https://media.discordapp.net/attachments/1/2/a.png?widths=1&width=9',
                plain,
            ),
        ).toBe('https://media.discordapp.net/attachments/1/2/a.png?widths=1'))

    test('não mexe em avatar', () => {
        const avatar = 'https://cdn.discordapp.com/avatars/1/a.webp?size=128'
        expect(toOriginalQuality(avatar, lossless)).toBe(avatar)
    })

    test('não mexe em emoji', () => {
        const emoji =
            'https://cdn.discordapp.com/emojis/1.gif?size=48&quality=lossless'
        expect(toOriginalQuality(emoji, plain)).toBe(emoji)
    })
})

describe('canUseOriginal', () => {
    test('padrão funciona em qualquer conexão', () => {
        expect(DefaultSettings.wifiOnly).toBe(false)
        expect(canUseOriginal(DefaultSettings, 'cellular')).toBe(true)
    })

    const wifiOnly = { ...DefaultSettings, wifiOnly: true }

    test('só no Wi-Fi libera no Wi-Fi', () =>
        expect(canUseOriginal(wifiOnly, 'wifi')).toBe(true))

    test('só no Wi-Fi libera no cabo', () =>
        expect(canUseOriginal(wifiOnly, 'ethernet')).toBe(true))

    test('só no Wi-Fi bloqueia nos dados móveis', () =>
        expect(canUseOriginal(wifiOnly, 'cellular')).toBe(false))

    test('só no Wi-Fi bloqueia quando não sabe a conexão', () =>
        expect(canUseOriginal(wifiOnly, undefined)).toBe(false))
})
