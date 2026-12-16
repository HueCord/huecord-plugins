import { RouteNames, Setting } from '../constants'
import * as HueCordThemesFontFamilySettingScreen from '../screens/HueCordThemesFontFamilySettingScreen'
import type { SettingsItem } from '@huecord/discord/modules/settings'

/** Font packs providing a specific font family. Opened from font families page; omitted from main settings list. */
const HueCordThemesFontFamilySetting: SettingsItem = {
	parent: null,
	type: 'route',
	useTitle: () => 'Font Family',
	unsearchable: true,
	screen: {
		route: RouteNames[Setting.HueCordThemesFontFamily],
		getComponent: () => HueCordThemesFontFamilySettingScreen.default,
	},
}

export default HueCordThemesFontFamilySetting
