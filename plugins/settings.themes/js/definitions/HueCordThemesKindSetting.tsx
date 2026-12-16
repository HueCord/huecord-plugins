import { RouteNames, Setting } from '../constants'
import * as HueCordThemesKindSettingScreen from '../screens/HueCordThemesKindSettingScreen'
import type { SettingsItem } from '@huecord/discord/modules/settings'

/** Groups offering a specific theme kind. Opened from dashboard tile; omitted from main settings list. */
const HueCordThemesKindSetting: SettingsItem = {
	parent: null,
	type: 'route',
	useTitle: () => 'Theme Items',
	unsearchable: true,
	screen: {
		route: RouteNames[Setting.HueCordThemesKind],
		getComponent: () => HueCordThemesKindSettingScreen.default,
	},
}

export default HueCordThemesKindSetting
