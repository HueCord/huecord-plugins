import { RouteNames, Setting } from '../constants'
import * as HueCordThemesPluginsSettingScreen from '../screens/HueCordThemesPluginsSettingScreen'
import type { SettingsItem } from '@huecord/discord/modules/settings'

const HueCordThemesPluginsSetting: SettingsItem = {
    parent: null,
    type: 'route',
    useTitle: () => 'Plugins de tema',
    screen: {
        route: RouteNames[Setting.HueCordThemesPlugins],
        getComponent: () => HueCordThemesPluginsSettingScreen.default,
    },
}

export default HueCordThemesPluginsSetting
