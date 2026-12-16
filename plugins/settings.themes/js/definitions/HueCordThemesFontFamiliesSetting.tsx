import { RouteNames, Setting } from '../constants'
import * as HueCordThemesFontFamiliesSettingScreen from '../screens/HueCordThemesFontFamiliesSettingScreen'
import type { SettingsItem } from '@huecord/discord/modules/settings'

/** Displays all font families supplied by registered packs. Opened from Fonts page; omitted from main settings list. */
const HueCordThemesFontFamiliesSetting: SettingsItem = {
	parent: null,
	type: 'route',
	useTitle: () => 'Font Families',
	unsearchable: true,
	screen: {
		route: RouteNames[Setting.HueCordThemesFontFamilies],
		getComponent: () => HueCordThemesFontFamiliesSettingScreen.default,
	},
}

export default HueCordThemesFontFamiliesSetting
