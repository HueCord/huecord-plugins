import type { ThemeBase } from './types'

export function defaultSemanticColors(
    names: string[],
    bases: ThemeBase[],
    resolve: (base: ThemeBase, name: string) => string | undefined,
) {
    const result: Partial<Record<ThemeBase, Record<string, string>>> = {}
    for (const base of bases) {
        const values: Record<string, string> = {}
        for (const name of names) {
            const value = resolve(base, name)
            if (value) values[name] = value
        }
        result[base] = values
    }
    return result
}
