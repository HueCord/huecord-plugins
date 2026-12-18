import { describe, expect, test } from 'bun:test'
import { hslOf, recolor, themeColorsOf } from '../js/recolor'
import type { Palette, Shades } from '../js/recolor'

const dark: Shades = {
    neutrals: [
        '#11111b',
        '#181825',
        '#1e1e2e',
        '#313244',
        '#45475a',
        '#585b70',
        '#a6adc8',
        '#cdd6f4',
    ],
    accent: '#cba6f7',
    red: '#f38ba8',
    orange: '#fab387',
    yellow: '#f9e2af',
    green: '#a6e3a1',
    teal: '#94e2d5',
    blue: '#89b4fa',
    pink: '#f5c2e7',
    purple: '#b4befe',
}

const light: Shades = {
    ...dark,
    neutrals: [
        '#4c4f69',
        '#6c6f85',
        '#9ca0b0',
        '#ccd0da',
        '#e6e9ef',
        '#eff1f5',
    ],
    accent: '#8839ef',
}

const palette: Palette = {
    id: 'teste',
    name: 'Teste',
    description: 'Paleta de teste',
    group: 'outros',
    dark,
    light,
}

const hue = (hex: string) => hslOf(hex)!.h
const lightness = (hex: string) => hslOf(hex)!.l

describe('recolor', () => {
    test('neutro mantém a luminosidade parecida', () => {
        const result = recolor('#313338', dark)
        expect(Math.abs(lightness(result) - lightness('#313338'))).toBeLessThan(
            0.08,
        )
        expect(result).not.toBe('#313338')
    })

    test('branco e preto vão para as pontas dos neutros', () => {
        expect(recolor('#ffffff', dark)).toBe('#cdd6f4')
        expect(recolor('#000000', dark)).toBe('#11111b')
    })

    test('a cor da marca vira o destaque', () =>
        expect(
            Math.abs(hue(recolor('#5865f2', dark)) - hue(dark.accent)),
        ).toBeLessThan(10))

    test('cores de status seguem a paleta', () => {
        expect(
            Math.abs(hue(recolor('#f23f43', dark)) - hue(dark.red)),
        ).toBeLessThan(10)
        expect(
            Math.abs(hue(recolor('#23a55a', dark)) - hue(dark.green)),
        ).toBeLessThan(10)
        expect(
            Math.abs(hue(recolor('#f0b232', dark)) - hue(dark.yellow)),
        ).toBeLessThan(10)
    })

    test('mantém a transparência', () =>
        expect(recolor('#31333880', dark).endsWith('80')).toBe(true))

    test('o que não é cor hex volta igual', () => {
        expect(recolor('transparent', dark)).toBe('transparent')
        expect(recolor('rgba(0, 0, 0, 0.5)', dark)).toBe('rgba(0, 0, 0, 0.5)')
    })
})

describe('themeColorsOf', () => {
    test('modos escuros usam a paleta escura e o claro usa a clara', () => {
        const colors = themeColorsOf(palette, {
            raw: { NEUTRAL_1: '#ffffff' },
            semantic: {
                dark: { BG: '#000000' },
                darker: { BG: '#000000' },
                midnight: { BG: '#000000' },
                light: { BG: '#000000' },
            },
        })
        expect(colors.semantic?.dark?.BG).toBe('#11111b')
        expect(colors.semantic?.darker?.BG).toBe('#11111b')
        expect(colors.semantic?.midnight?.BG).toBe('#11111b')
        expect(colors.semantic?.light?.BG).toBe('#4c4f69')
        expect(colors.raw).toBeUndefined()
    })

    test('sem cores semânticas recolore as cores brutas', () =>
        expect(
            themeColorsOf(palette, { raw: { NEUTRAL_100: '#000000' } }),
        ).toEqual({ raw: { NEUTRAL_100: '#11111b' } }))
})

function luminance(hex: string) {
    const [r, g, b] = [1, 3, 5].map(i => {
        const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    }) as [number, number, number]
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string) {
    const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p) as [
        number,
        number,
    ]
    return (x + 0.05) / (y + 0.05)
}

describe('texto sobre o destaque', () => {
    const semantic = {
        dark: {
            CONTROL_PRIMARY_TEXT_DEFAULT: '#ffffff',
            CONTROL_BRAND_FOREGROUND: '#ffffff',
            TEXT_STRONG: '#ffffff',
            BUTTON_OUTLINE_PRIMARY_TEXT: '#ffffff',
        },
    }

    test('texto de botão de destaque fica legível em paleta pastel', () => {
        const colors = themeColorsOf(palette, { raw: {}, semantic })
        for (const name of [
            'CONTROL_PRIMARY_TEXT_DEFAULT',
            'CONTROL_BRAND_FOREGROUND',
        ])
            expect(
                contrast(colors.semantic!.dark![name]!, dark.accent),
            ).toBeGreaterThanOrEqual(4.5)
    })

    test('texto comum e de contorno seguem os neutros da paleta', () => {
        const colors = themeColorsOf(palette, { raw: {}, semantic })
        expect(colors.semantic!.dark!.TEXT_STRONG).toBe('#cdd6f4')
        expect(colors.semantic!.dark!.BUTTON_OUTLINE_PRIMARY_TEXT).toBe(
            '#cdd6f4',
        )
    })

    test('destaque escuro mantém texto branco', () => {
        const deep: Palette = {
            ...palette,
            dark: { ...dark, accent: '#5b2bd6' },
        }
        const colors = themeColorsOf(deep, { raw: {}, semantic })
        expect(colors.semantic!.dark!.CONTROL_PRIMARY_TEXT_DEFAULT).toBe(
            '#ffffff',
        )
    })
})

describe('cache', () => {
    test('mesma paleta e mesmas cores do Discord devolvem o mesmo resultado', () => {
        const discord = { raw: {}, semantic: { dark: { BG: '#000000' } } }
        expect(themeColorsOf(palette, discord)).toBe(
            themeColorsOf(palette, discord),
        )
    })
})
