import { RouteNames, Setting } from '../constants'
import * as HueCordThemesPluginsSettingScreen from '../screens/HueCordThemesPluginsSettingScreen'
import type { SettingsItem } from '@huecord/discord/modules/settings'

/** Management screen for installed theme plugins. Opened from Themes screen; omitted from main settings list. */
const HueCordThemesPluginsSetting: SettingsItem = {
	parent: null,
	type: 'route',
	useTitle: () => 'Theme Plugins',
	screen: {
		route: RouteNames[Setting.HueCordThemesPlugins],
		getComponent: () => HueCordThemesPluginsSettingScreen.default,
	},
}

export default HueCordThemesPluginsSetting
