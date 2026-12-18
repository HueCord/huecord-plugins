export type ThemeBase = 'dark' | 'darker' | 'light' | 'midnight'

export interface ThemeColors {
    semantic?: Partial<Record<ThemeBase, Record<string, string>>>
    raw?: Record<string, string>
}

export interface ThemeGroupDefinition {
    name: string
    description?: string
}

export interface DiscordColors {
    raw: Record<string, string>
    semantic?: Partial<Record<ThemeBase, Record<string, string>>>
}

export interface ThemeBackground {
    path: string
    opacity?: number
    blur?: number
    dimming?: number
}

export interface ThemeDefinition {
    name: string
    description?: string
    getColors(discord: DiscordColors): ThemeColors
    background?: ThemeBackground
}

export interface FontVariant {
    path: string
    weight?: number
    italic?: boolean
    axes?: Record<string, number>
}

export interface FontPackDefinition {
    name: string
    description?: string
    families: Record<string, FontVariant[] | 'system-ui'>
}

export interface IconPackDefinition {
    name: string
    description?: string
    icons: Record<string, string>
}

export interface EmojiPackDefinition {
    name: string
    description?: string
    images?: string
    font?: string
}

export interface ThemesApi {
    registerGroup(groupId: string, group: ThemeGroupDefinition): void
    registerTheme(
        groupId: string,
        themeId: string,
        theme: ThemeDefinition,
    ): void
    registerFontPack(
        groupId: string,
        packId: string,
        pack: FontPackDefinition,
    ): void
    registerIconPack(
        groupId: string,
        packId: string,
        pack: IconPackDefinition,
    ): void
    registerEmojiPack(
        groupId: string,
        packId: string,
        pack: EmojiPackDefinition,
    ): void
}

export interface ColorsSelection {
    plugin: string
    group: string
    theme: string
    values: ThemeColors
}

export interface FontSource {
    plugin: string
    group: string
    pack: string
    variants: Required<FontVariant>[]
}

export interface FontsSelection {
    families: Record<string, FontSource>
}

export type FontRole = 'sans' | 'mono'

export interface IconsSelection {
    plugin: string
    group: string
    pack: string
    icons: Record<string, string>
    drawables: Record<string, string>
}

export interface EmojiSelection {
    plugin: string
    group: string
    pack: string
    images?: string
    font?: string
}

export interface BackgroundSettings {
    source: 'theme' | 'custom' | 'none'
    path?: string
    opacity?: number
    blur?: number
    dimming?: number
}

export interface ThemesState {
    format: number
    colors?: ColorsSelection
    fonts?: FontsSelection
    icons?: IconsSelection
    emoji?: EmojiSelection
    background?: BackgroundSettings
}
