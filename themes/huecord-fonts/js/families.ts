import type { FontVariant } from '@huecord/themes-api/types'
import type { FontEntry, FontFile } from './fonts'

export const SansFamilies: Record<string, number> = {
    'ggsans-Normal': 400,
    'ggsans-Medium': 500,
    'ggsans-Semibold': 600,
    'ggsans-Bold': 700,
    'ggsans-ExtraBold': 800,
}

export const MonoFamilies: Record<string, number> = {
    'ggmono-Normal': 400,
    'ggmono-Bold': 700,
    'SourceCodePro-Normal': 400,
    'SourceCodePro-Bold': 700,
}

function distanceOf(file: FontFile, weight: number): number {
    if (file.range) {
        const [min, max] = file.range
        return weight < min ? min - weight : weight > max ? weight - max : 0
    }
    return Math.abs((file.weight ?? 400) - weight)
}

function closestFile(files: FontFile[], weight: number): FontFile | undefined {
    let best: FontFile | undefined
    for (const file of files)
        if (!best || distanceOf(file, weight) < distanceOf(best, weight))
            best = file
    return best
}

function variantOf(
    file: FontFile,
    weight: number,
    italic: boolean,
): FontVariant {
    const variant: FontVariant = { path: file.path, weight }
    if (italic) variant.italic = true
    if (file.range) {
        const [min, max] = file.range
        variant.axes = {
            ...file.axes,
            wght: Math.min(Math.max(weight, min), max),
        }
    } else if (file.axes) variant.axes = { ...file.axes }
    return variant
}

export function familiesOf(font: FontEntry): Record<string, FontVariant[]> {
    const targets = font.role === 'mono' ? MonoFamilies : SansFamilies
    const upright = font.files.filter(file => !file.italic)
    const italic = font.files.filter(file => file.italic)
    const families: Record<string, FontVariant[]> = {}

    for (const [family, weight] of Object.entries(targets)) {
        const variants: FontVariant[] = []
        const uprightFile = closestFile(upright, weight)
        if (uprightFile) variants.push(variantOf(uprightFile, weight, false))
        const italicFile = closestFile(italic, weight)
        if (italicFile) variants.push(variantOf(italicFile, weight, true))
        families[family] = variants
    }

    return families
}
