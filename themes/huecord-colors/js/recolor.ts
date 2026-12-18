import type {
    DiscordColors,
    ThemeBase,
    ThemeColors,
} from '@huecord/themes-api/types'

export interface Shades {
    neutrals: string[]
    accent: string
    red: string
    orange: string
    yellow: string
    green: string
    teal: string
    blue: string
    pink: string
    purple: string
}

export type PaletteGroup =
    | 'catppuccin'
    | 'classicos'
    | 'rose-pine'
    | 'tokyo-night'
    | 'huecord'
    | 'outros'

export interface Palette {
    id: string
    name: string
    description: string
    group: PaletteGroup
    dark: Shades
    light: Shades
}

interface Rgb {
    r: number
    g: number
    b: number
}

interface Hsl {
    h: number
    s: number
    l: number
}

type Hue = Exclude<keyof Shades, 'neutrals'>

const HexColor = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i
const NeutralSaturation = 0.22

const References: Record<Hue, string> = {
    accent: '#5865f2',
    red: '#f23f43',
    orange: '#e67e22',
    yellow: '#f0b232',
    green: '#23a55a',
    teal: '#1abc9c',
    blue: '#00a8fc',
    pink: '#eb459e',
    purple: '#9b59b6',
}

const HueRanges: [number, number, Hue][] = [
    [15, 40, 'orange'],
    [40, 70, 'yellow'],
    [70, 165, 'green'],
    [165, 195, 'teal'],
    [195, 225, 'blue'],
    [225, 255, 'accent'],
    [255, 290, 'purple'],
    [290, 345, 'pink'],
]

const DarkBases: ThemeBase[] = ['dark', 'darker', 'midnight']

function rgbOf(hex: string): Rgb | undefined {
    const match = HexColor.exec(hex)
    if (!match) return
    const value = Number.parseInt(match[1]!, 16)
    return {
        r: ((value >> 16) & 255) / 255,
        g: ((value >> 8) & 255) / 255,
        b: (value & 255) / 255,
    }
}

function hexOf({ r, g, b }: Rgb) {
    return `#${[r, g, b]
        .map(channel =>
            Math.round(Math.min(1, Math.max(0, channel)) * 255)
                .toString(16)
                .padStart(2, '0'),
        )
        .join('')}`
}

function toHsl({ r, g, b }: Rgb): Hsl {
    const max = Math.max(r, g, b)
    const min = Math.min(r, g, b)
    const l = (max + min) / 2
    const d = max - min
    if (!d) return { h: 0, s: 0, l }

    const s = d / (1 - Math.abs(2 * l - 1))
    let h: number
    if (max === r) h = ((g - b) / d) % 6
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    return { h: (h * 60 + 360) % 360, s, l }
}

function fromHsl({ h, s, l }: Hsl): Rgb {
    const c = (1 - Math.abs(2 * l - 1)) * s
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
    const m = l - c / 2
    const [r, g, b] =
        h < 60
            ? [c, x, 0]
            : h < 120
              ? [x, c, 0]
              : h < 180
                ? [0, c, x]
                : h < 240
                  ? [0, x, c]
                  : h < 300
                    ? [x, 0, c]
                    : [c, 0, x]
    return { r: r + m, g: g + m, b: b + m }
}

export function hexFromHsl(h: number, s: number, l: number) {
    return hexOf(fromHsl({ h: ((h % 360) + 360) % 360, s, l }))
}

export function hslOf(hex: string) {
    const rgb = rgbOf(hex)
    return rgb && toHsl(rgb)
}

function hueOf(h: number): Hue {
    for (const [from, to, hue] of HueRanges) if (h >= from && h < to) return hue
    return 'red'
}

interface Stop {
    rgb: Rgb
    l: number
}

const stopsCache = new WeakMap<string[], Stop[]>()

function stopsOf(neutrals: string[]) {
    let stops = stopsCache.get(neutrals)
    if (!stops) {
        stops = neutrals
            .map(hex => ({ rgb: rgbOf(hex)!, l: hslOf(hex)!.l }))
            .sort((a, b) => a.l - b.l)
        stopsCache.set(neutrals, stops)
    }
    return stops
}

function neutralOf(l: number, neutrals: string[]) {
    const stops = stopsOf(neutrals)
    const first = stops[0]!
    const last = stops[stops.length - 1]!
    if (l <= first.l) return first.rgb
    if (l >= last.l) return last.rgb

    for (let i = 1; i < stops.length; i++) {
        const to = stops[i]!
        if (l > to.l) continue
        const from = stops[i - 1]!
        const t = (l - from.l) / (to.l - from.l || 1)
        return {
            r: from.rgb.r + (to.rgb.r - from.rgb.r) * t,
            g: from.rgb.g + (to.rgb.g - from.rgb.g) * t,
            b: from.rgb.b + (to.rgb.b - from.rgb.b) * t,
        }
    }
    return last.rgb
}

function accentOf(color: Hsl, shades: Shades): Rgb {
    const hue = hueOf(color.h)
    const target = hslOf(shades[hue])!
    const reference = hslOf(References[hue])!
    return fromHsl({
        h: target.h,
        s: target.s,
        l: Math.min(1, Math.max(0, target.l + color.l - reference.l)),
    })
}

export function recolor(hex: string, shades: Shades) {
    const match = HexColor.exec(hex)
    const rgb = rgbOf(hex)
    if (!match || !rgb) return hex

    const color = toHsl(rgb)
    const result =
        color.s < NeutralSaturation
            ? neutralOf(color.l, shades.neutrals)
            : accentOf(color, shades)
    return hexOf(result) + (match[2]?.toLowerCase() ?? '')
}

const OnAccent =
    /^(CONTROL|BADGE|BUTTON|REDESIGN_BUTTON)_(?!.*(OUTLINE|OVERLAY|SECONDARY|TERTIARY)).*(BRAND|PRIMARY).*(TEXT|FOREGROUND|ICON)/
const White = '#ffffff'
const ReadableContrast = 4.5

function luminanceOf(hex: string) {
    const { r, g, b } = rgbOf(hex)!
    const [lr, lg, lb] = [r, g, b].map(c => {
        const v = c / 255
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    }) as [number, number, number]
    return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb
}

function contrastOf(a: string, b: string) {
    const x = luminanceOf(a)
    const y = luminanceOf(b)
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

function onAccentOf(shades: Shades) {
    if (contrastOf(White, shades.accent) >= ReadableContrast) return White
    const darkest = hexOf(stopsOf(shades.neutrals)[0]!.rgb)
    return contrastOf(darkest, shades.accent) > contrastOf(White, shades.accent)
        ? darkest
        : White
}

function isLightNeutral(hex: string) {
    const color = hslOf(hex)
    return Boolean(color && color.s < NeutralSaturation && color.l > 0.9)
}

const recolorCache = new WeakMap<Shades, Map<string, string>>()

function cachedRecolor(hex: string, shades: Shades) {
    let cache = recolorCache.get(shades)
    if (!cache) recolorCache.set(shades, (cache = new Map()))
    let result = cache.get(hex)
    if (result === undefined) cache.set(hex, (result = recolor(hex, shades)))
    return result
}

function recolorAll(values: Record<string, string>, shades: Shades) {
    const onAccent = onAccentOf(shades)
    const result: Record<string, string> = {}
    for (const [name, value] of Object.entries(values))
        result[name] =
            OnAccent.test(name) && isLightNeutral(value)
                ? onAccent + (HexColor.exec(value)?.[2]?.toLowerCase() ?? '')
                : cachedRecolor(value, shades)
    return result
}

const themeCache = new WeakMap<object, WeakMap<Palette, ThemeColors>>()

export function themeColorsOf(
    palette: Palette,
    discord: DiscordColors,
): ThemeColors {
    const key = discord.semantic ?? discord.raw
    let byPalette = themeCache.get(key)
    if (!byPalette) themeCache.set(key, (byPalette = new WeakMap()))
    let colors = byPalette.get(palette)
    if (!colors)
        byPalette.set(palette, (colors = computeColors(palette, discord)))
    return colors
}

function computeColors(palette: Palette, discord: DiscordColors): ThemeColors {
    if (!discord.semantic) return { raw: recolorAll(discord.raw, palette.dark) }

    const semantic: NonNullable<ThemeColors['semantic']> = {}
    for (const [base, values] of Object.entries(discord.semantic) as [
        ThemeBase,
        Record<string, string>,
    ][])
        semantic[base] = recolorAll(
            values,
            DarkBases.includes(base) ? palette.dark : palette.light,
        )
    return { semantic }
}
