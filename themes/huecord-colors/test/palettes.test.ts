import { describe, expect, test } from 'bun:test'
import { derivedLight, Groups, Palettes } from '../js/palettes'
import { hslOf } from '../js/recolor'
import type { Shades } from '../js/recolor'

const Hex = /^#[0-9a-f]{6}$/

function colorsOf(shades: Shades) {
    const { neutrals, ...rest } = shades
    return [...neutrals, ...Object.values(rest)]
}

function ascending(neutrals: string[]) {
    const values = neutrals.map(hex => hslOf(hex)!.l)
    return values.every((value, i) => !i || value >= values[i - 1]!)
}

describe('Palettes', () => {
    test('tem entre 36 e 45 temas com ids únicos', () => {
        expect(Palettes.length).toBeGreaterThanOrEqual(36)
        expect(Palettes.length).toBeLessThanOrEqual(45)
        expect(new Set(Palettes.map(p => p.id)).size).toBe(Palettes.length)
    })

    test('toda cor é hex de 6 dígitos em minúsculas', () => {
        for (const palette of Palettes)
            for (const color of [
                ...colorsOf(palette.dark),
                ...colorsOf(palette.light),
            ])
                expect(color, `${palette.id}: ${color}`).toMatch(Hex)
    })

    test('neutros têm de 6 a 12 cores do mais escuro ao mais claro', () => {
        for (const palette of Palettes)
            for (const shades of [palette.dark, palette.light]) {
                expect(
                    shades.neutrals.length,
                    palette.id,
                ).toBeGreaterThanOrEqual(6)
                expect(shades.neutrals.length, palette.id).toBeLessThanOrEqual(
                    12,
                )
                expect(ascending(shades.neutrals), palette.id).toBe(true)
            }
    })

    test('todo grupo existe', () => {
        for (const palette of Palettes)
            expect(Object.keys(Groups)).toContain(palette.group)
    })

    test('o modo claro é claro e o escuro é escuro', () => {
        for (const palette of Palettes) {
            const darkest = (s: Shades) => hslOf(s.neutrals[0]!)!.l
            const lightest = (s: Shades) =>
                hslOf(s.neutrals[s.neutrals.length - 1]!)!.l
            expect(darkest(palette.dark), palette.id).toBeLessThan(0.25)
            expect(lightest(palette.light), palette.id).toBeGreaterThan(0.85)
        }
    })
})

describe('derivedLight', () => {
    const dark: Shades = {
        neutrals: [
            '#191724',
            '#26233a',
            '#524f67',
            '#908caa',
            '#e0def4',
            '#ffffff',
        ],
        accent: '#c4a7e7',
        red: '#eb6f92',
        orange: '#ebbcba',
        yellow: '#f6c177',
        green: '#9ccfd8',
        teal: '#9ccfd8',
        blue: '#31748f',
        pink: '#ebbcba',
        purple: '#c4a7e7',
    }

    test('gera neutros claros em ordem e destaques escurecidos', () => {
        const light = derivedLight(dark)
        expect(ascending(light.neutrals)).toBe(true)
        expect(hslOf(light.neutrals.at(-1)!)!.l).toBeGreaterThan(0.95)
        expect(hslOf(light.accent)!.l).toBeLessThanOrEqual(0.5)
        expect(
            Math.abs(hslOf(light.accent)!.h - hslOf(dark.accent)!.h),
        ).toBeLessThan(2)
        for (const color of colorsOf(light)) expect(color).toMatch(Hex)
    })
})
