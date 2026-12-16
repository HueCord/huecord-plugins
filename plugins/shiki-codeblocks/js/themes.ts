import { getIndex } from './assets'
import { DiscordThemeName } from './discord'

export type ThemeName = string

interface ThemeInfo {
    label: string
    type?: 'dark' | 'light'
}

let themes: Record<ThemeName, ThemeInfo> | undefined

export function getThemes() {
    themes ??= {
        [DiscordThemeName]: { label: 'Discord' },
        ...getIndex().themes,
    }
    return themes
}

export function themesOfType(type: 'dark' | 'light') {
    const themes = getThemes()
    return Object.keys(themes).filter(
        name => (themes[name]!.type ?? type) === type,
    )
}
