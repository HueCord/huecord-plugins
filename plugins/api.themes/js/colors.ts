import { getModules } from '@huecord/modules/finders'
import { withProps } from '@huecord/modules/finders/filters'
import { before, instead } from '@huecord/patcher'
import { useSyncExternalStore } from 'react'
import { defaultSemanticColors } from './semantic'
import type { PreInitPluginApi } from '@huecord/plugins/types'
import type { FC } from 'react'
import type { DiscordColors, ThemeBase, ThemeColors } from './types'

type PluginCleanupApi = PreInitPluginApi['cleanup']

interface SemanticColorContext {
    isProfileTheme?: boolean
    gradient?: { theme?: string } | null
}

export const ownGradientSettings = new WeakMap<object, number>()
export const ownGradients = new WeakMap<object, number>()

export const SurfaceColor = 'BACKGROUND_BASE_LOWER'

const DimmedSurfaces = new Set([
    'BACKGROUND_BASE_LOW',
    'BACKGROUND_BASE_LOWEST',
    'CHANNEL_BACKGROUND_DEFAULT',
    'MOBILE_FLOATINGBAR_BACKGROUND',
    'MOBILE_FLOATINGBAR_BACKGROUND_HIGHER',
])

const ClearedSurfaces = new Set(['PANEL_BG'])

interface TokensModule {
    RawColor: Record<string, string>
    SemanticColor: Record<string, unknown>
    default: {
        colors: Record<string, object>
        internal: {
            getSemanticColorName(color: object): string
            resolveSemanticColor(
                theme: ThemeBase,
                color: object,
                context?: SemanticColorContext,
            ): string
        }
    }
}

let colors: ThemeColors | undefined
let rawColors: Record<string, string> | undefined
let tokensModule: TokensModule | undefined
const rawOriginals: Record<string, string> = {}

export function patchColorTokens(cleanup: PluginCleanupApi) {
    cleanup(
        getModules(
            withProps<TokensModule>('RawColor', 'SemanticColor'),
            tokens => {
                tokensModule = tokens
                rawColors = tokens.RawColor
                applyRawColors()

                const { internal } = tokens.default
                cleanup(
                    instead(
                        internal,
                        'resolveSemanticColor',
                        (args, original) => {
                            const [theme, color, context] = args
                            const gradient = context?.gradient
                            const dimming = gradient
                                ? ownGradients.get(gradient)
                                : undefined

                            if (dimming !== undefined) {
                                const name =
                                    internal.getSemanticColorName(color)
                                const alpha = ClearedSurfaces.has(name)
                                    ? 0
                                    : DimmedSurfaces.has(name)
                                      ? dimming
                                      : undefined
                                const dimmed =
                                    alpha !== undefined &&
                                    dimmedSurfaceOf(theme, context, alpha)
                                if (dimmed) return dimmed
                            }

                            if (
                                colors?.semantic &&
                                !context?.isProfileTheme &&
                                (!gradient || dimming !== undefined)
                            ) {
                                const name =
                                    internal.getSemanticColorName(color)
                                const value = colors.semantic[theme]?.[name]
                                if (value) {
                                    if (gradient && value.length === 7) {
                                        const resolved = Reflect.apply(
                                            original,
                                            internal,
                                            args,
                                        )
                                        if (/^#[0-9a-f]{8}$/i.test(resolved))
                                            return value + resolved.slice(7)
                                    }
                                    return value
                                }
                            }

                            return Reflect.apply(original, internal, args)
                        },
                    ),
                )
            },
            { cached: true },
        ),
    )
}

function dimmedSurfaceOf(
    theme: ThemeBase,
    context: SemanticColorContext | undefined,
    alpha: number,
) {
    const { colors: tokens, internal } = tokensModule!.default
    const surface = internal.resolveSemanticColor(
        theme,
        tokens[SurfaceColor]!,
        {
            ...context,
            gradient: null,
        },
    )
    if (!/^#[0-9a-f]{6}/i.test(surface)) return

    return (
        surface.slice(0, 7) +
        Math.round(alpha * 255)
            .toString(16)
            .padStart(2, '0')
    )
}

export function resolvePreviewColors(
    preview: ThemeColors | undefined,
    theme: ThemeBase,
    names: string[],
    context?: SemanticColorContext,
) {
    if (!tokensModule) return

    const { colors: tokens, internal } = tokensModule.default
    const current = colors
    setThemeColors(preview)
    try {
        return names.map(name =>
            internal.resolveSemanticColor(theme, tokens[name]!, context),
        )
    } finally {
        setThemeColors(current)
    }
}

export function resolveSemanticColor(theme: ThemeBase, name: string) {
    if (!tokensModule) return

    const { colors: tokens, internal } = tokensModule.default
    const token = tokens[name]
    if (token) return internal.resolveSemanticColor(theme, token)
}

const Bases: ThemeBase[] = ['dark', 'darker', 'light', 'midnight']

let semanticDefaults:
    | { module: TokensModule; values: DiscordColors['semantic'] }
    | undefined

function semanticColors() {
    if (!tokensModule) return
    if (semanticDefaults?.module === tokensModule)
        return semanticDefaults.values

    const { colors: tokens, internal } = tokensModule.default
    const current = colors
    setThemeColors(undefined)
    try {
        const values = defaultSemanticColors(
            Object.keys(tokens),
            Bases,
            (base, name) => {
                try {
                    return internal.resolveSemanticColor(base, tokens[name]!)
                } catch {}
            },
        )
        semanticDefaults = { module: tokensModule, values }
        return values
    } finally {
        setThemeColors(current)
    }
}

export function discordColors(): DiscordColors | undefined {
    if (rawColors)
        return {
            raw: { ...rawColors, ...rawOriginals },
            semantic: semanticColors(),
        }
}

interface RootThemeContextProviderProps {
    enabledExperiments?: string[]
}

interface RootThemeContextModule {
    RootThemeContextProvider: FC<RootThemeContextProviderProps>
    DisableCustomTheme: unknown
}

let colorsVersion = 0
const versionListeners = new Set<() => void>()
const noExperiments: string[] = []
const versionedExperiments = new WeakMap<
    string[],
    { version: number; value: string[] }
>()

export function patchThemeContext(cleanup: PluginCleanupApi) {
    cleanup(
        getModules(
            withProps<RootThemeContextModule>(
                'RootThemeContextProvider',
                'DisableCustomTheme',
            ),
            module => {
                cleanup(
                    before(module, 'RootThemeContextProvider', args => {
                        const version = useSyncExternalStore(
                            subscribeColorsVersion,
                            getColorsVersion,
                        )

                        const [props] = args

                        props.enabledExperiments = experimentsWithVersion(
                            props.enabledExperiments ?? noExperiments,
                            version,
                        )

                        return args
                    }),
                )
            },
            { cached: true },
        ),
    )
}

export function refreshThemedComponents() {
    colorsVersion++
    for (const listener of versionListeners) listener()
}

function subscribeColorsVersion(listener: () => void) {
    versionListeners.add(listener)
    return () => {
        versionListeners.delete(listener)
    }
}

function getColorsVersion() {
    return colorsVersion
}

const KeyPrefix = 'huecord-themes-colors:'

function experimentsWithVersion(experiments: string[], version: number) {
    const cached = versionedExperiments.get(experiments)
    if (cached?.version === version) return cached.value

    const value = [
        ...experiments.filter(name => !name.startsWith(KeyPrefix)),
        `${KeyPrefix}${version}`,
    ]

    versionedExperiments.set(experiments, { version, value })
    return value
}

export function setThemeColors(next: ThemeColors | undefined) {
    restoreRawColors()
    colors = next
    applyRawColors()
}

function applyRawColors() {
    if (!rawColors || !colors?.raw) return

    for (const [name, value] of Object.entries(colors.raw)) {
        if (!(name in rawColors)) continue
        rawOriginals[name] ??= rawColors[name]!
        rawColors[name] = value
    }
}

function restoreRawColors() {
    if (!rawColors) return

    for (const name in rawOriginals) {
        rawColors[name] = rawOriginals[name]!
        delete rawOriginals[name]
    }
}
