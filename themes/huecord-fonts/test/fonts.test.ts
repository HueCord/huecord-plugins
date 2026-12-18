import { describe, expect, test } from 'bun:test'
import { existsSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { familiesOf, MonoFamilies, SansFamilies } from '../js/families'
import { Fonts } from '../js/fonts'

const Root = join(import.meta.dir, '..')
const MaxAssetsBytes = 5 * 1000 * 1000

function sizeOf(path: string): number {
    const stat = statSync(path)
    if (!stat.isDirectory()) return stat.size
    return readdirSync(path).reduce(
        (total, name) => total + sizeOf(join(path, name)),
        0,
    )
}

describe('Fonts', () => {
    test('tem 18 fontes sem serifa e 6 monoespaçadas', () => {
        expect(Fonts.filter(font => font.role === 'sans')).toHaveLength(18)
        expect(Fonts.filter(font => font.role === 'mono')).toHaveLength(6)
    })

    test('ids são únicos', () => {
        expect(new Set(Fonts.map(font => font.id)).size).toBe(Fonts.length)
    })

    test('todo arquivo existe em assets/fonts', () => {
        for (const font of Fonts) {
            expect(font.files.length).toBeGreaterThan(0)
            for (const file of font.files) {
                expect(file.path.startsWith('assets/fonts/')).toBe(true)
                expect(existsSync(join(Root, file.path))).toBe(true)
            }
        }
    })

    test('assets cabe em 5 MB', () => {
        expect(sizeOf(join(Root, 'assets'))).toBeLessThanOrEqual(MaxAssetsBytes)
    })

    test('toda fonte tem a licença em assets/fonts/LICENSES', () => {
        for (const font of Fonts)
            expect(
                existsSync(
                    join(Root, 'assets/fonts/LICENSES', `${font.id}.txt`),
                ),
            ).toBe(true)
    })

    test('nenhuma fonte é Ubuntu', () => {
        for (const font of Fonts) {
            expect(font.id.toLowerCase()).not.toContain('ubuntu')
            expect(font.name.toLowerCase()).not.toContain('ubuntu')
        }
    })

    test('nome e descrição preenchidos', () => {
        for (const font of Fonts) {
            expect(font.name.length).toBeGreaterThan(0)
            expect(font.description.length).toBeGreaterThan(0)
        }
    })
})

describe('familiesOf', () => {
    test('sem serifa mapeia os pesos do gg sans', () => {
        expect(SansFamilies).toEqual({
            'ggsans-Normal': 400,
            'ggsans-Medium': 500,
            'ggsans-Semibold': 600,
            'ggsans-Bold': 700,
            'ggsans-ExtraBold': 800,
        })
        for (const font of Fonts.filter(font => font.role === 'sans'))
            expect(Object.keys(familiesOf(font)).sort()).toEqual(
                Object.keys(SansFamilies).sort(),
            )
    })

    test('monoespaçadas mapeiam as famílias mono do Discord', () => {
        expect(MonoFamilies).toEqual({
            'ggmono-Normal': 400,
            'ggmono-Bold': 700,
            'SourceCodePro-Normal': 400,
            'SourceCodePro-Bold': 700,
        })
        for (const font of Fonts.filter(font => font.role === 'mono'))
            expect(Object.keys(familiesOf(font)).sort()).toEqual(
                Object.keys(MonoFamilies).sort(),
            )
    })

    test('cada família usa o peso dela e tem itálico quando a fonte tem', () => {
        for (const font of Fonts) {
            const hasItalic = font.files.some(file => file.italic)
            for (const [family, variants] of Object.entries(familiesOf(font))) {
                const weight = { ...SansFamilies, ...MonoFamilies }[family]
                const upright = variants.filter(variant => !variant.italic)
                const italic = variants.filter(variant => variant.italic)
                expect(upright).toHaveLength(1)
                expect(italic).toHaveLength(hasItalic ? 1 : 0)
                for (const variant of variants)
                    expect(variant.weight).toBe(weight!)
            }
        }
    })

    test('fonte variável recebe o eixo wght dentro do intervalo do arquivo', () => {
        const font = {
            id: 'x',
            name: 'X',
            description: 'X',
            role: 'sans' as const,
            files: [
                {
                    path: 'assets/fonts/X.ttf',
                    range: [300, 700] as [number, number],
                },
            ],
        }
        const families = familiesOf(font)
        expect(families['ggsans-Normal']).toEqual([
            { path: 'assets/fonts/X.ttf', weight: 400, axes: { wght: 400 } },
        ])
        expect(families['ggsans-ExtraBold']).toEqual([
            { path: 'assets/fonts/X.ttf', weight: 800, axes: { wght: 700 } },
        ])
    })

    test('fonte estática usa o arquivo de peso mais próximo', () => {
        const font = {
            id: 'y',
            name: 'Y',
            description: 'Y',
            role: 'sans' as const,
            files: [
                { path: 'assets/fonts/Y-Regular.ttf', weight: 400 },
                { path: 'assets/fonts/Y-Bold.ttf', weight: 700 },
                {
                    path: 'assets/fonts/Y-Italic.ttf',
                    weight: 400,
                    italic: true,
                },
            ],
        }
        const families = familiesOf(font)
        expect(families['ggsans-Medium']).toEqual([
            { path: 'assets/fonts/Y-Regular.ttf', weight: 500 },
            { path: 'assets/fonts/Y-Italic.ttf', weight: 500, italic: true },
        ])
        expect(families['ggsans-Semibold']![0]!.path).toBe(
            'assets/fonts/Y-Bold.ttf',
        )
        expect(families['ggsans-ExtraBold']![0]!.path).toBe(
            'assets/fonts/Y-Bold.ttf',
        )
    })
})
