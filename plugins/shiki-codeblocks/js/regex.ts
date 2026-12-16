import { EmulatedRegExp, toRegExpDetails } from 'oniguruma-to-es'
import type { ToRegExpOptions } from 'oniguruma-to-es'

export type PrecompiledRegex =
    | [pattern: string, flags: string, options?: Record<string, unknown>]
    | null

const Options: ToRegExpOptions = {
    global: true,
    hasIndices: true,
    lazyCompileLength: 3e3,
    target: 'ES2018',
    rules: {
        allowOrphanBackrefs: true,
        asciiWordBoundaries: true,
        captureGroup: true,
        recursionLimit: 5,
        singleline: true,
    },
}

export function precompile(source: string): PrecompiledRegex {
    try {
        const { pattern, flags, options } = toRegExpDetails(source, Options)
        return options ? [pattern, flags, options] : [pattern, flags]
    } catch {
        return null
    }
}

export function construct([
    pattern,
    flags,
    options,
]: NonNullable<PrecompiledRegex>) {
    return options
        ? new EmulatedRegExp(pattern, flags, options)
        : new RegExp(pattern, flags)
}
