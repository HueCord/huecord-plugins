import manifest from '../../manifest.json' with { type: 'json' }
import type { PluginMatch } from '@huecord/types/plugins/settings.plugins'

const ThemesApiId = 'huecord.api.themes'

export const isThemePlugin: PluginMatch = plugin =>
    plugin.id !== manifest.id &&
    (plugin.dependencies[ThemesApiId]?.optional === false ||
        plugin.id === ThemesApiId)
