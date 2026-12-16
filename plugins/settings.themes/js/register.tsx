import {
    addSettingsItemToSection,
    refreshSettings,
    registerSettingsItems,
} from '@huecord/discord/modules/settings'
import { Setting } from './constants'
import HueCordThemesBackgroundSetting from './definitions/HueCordThemesBackgroundSetting'
import HueCordThemesBrowseSetting from './definitions/HueCordThemesBrowseSetting'
import HueCordThemesFontFamiliesSetting from './definitions/HueCordThemesFontFamiliesSetting'
import HueCordThemesFontFamilySetting from './definitions/HueCordThemesFontFamilySetting'
import HueCordThemesGroupSetting from './definitions/HueCordThemesGroupSetting'
import HueCordThemesKindSetting from './definitions/HueCordThemesKindSetting'
import HueCordThemesPluginsSetting from './definitions/HueCordThemesPluginsSetting'
import HueCordThemesSetting from './definitions/HueCordThemesSetting'

export default function register() {
    const unregisterItems = registerSettingsItems({
        [Setting.HueCordThemes]: HueCordThemesSetting,
        [Setting.HueCordThemesKind]: HueCordThemesKindSetting,
        [Setting.HueCordThemesGroup]: HueCordThemesGroupSetting,
        [Setting.HueCordThemesFontFamilies]: HueCordThemesFontFamiliesSetting,
        [Setting.HueCordThemesFontFamily]: HueCordThemesFontFamilySetting,
        [Setting.HueCordThemesPlugins]: HueCordThemesPluginsSetting,
        [Setting.HueCordThemesBrowse]: HueCordThemesBrowseSetting,
        [Setting.HueCordThemesBackground]: HueCordThemesBackgroundSetting,
    })
    const removeFromSection = addSettingsItemToSection(
        'HUECORD',
        Setting.HueCordThemes,
        2,
    )

    refreshSettings()

    return () => {
        removeFromSection()
        unregisterItems()
        refreshSettings()
    }
}
