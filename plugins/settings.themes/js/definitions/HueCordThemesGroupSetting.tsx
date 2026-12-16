import { RouteNames, Setting } from '../constants'
import * as HueCordThemesGroupSettingScreen from '../screens/HueCordThemesGroupSettingScreen'
import type { SettingsItem } from '@huecord/discord/modules/settings'

/** Complete option list for a single group. Opened from "See all"; omitted from main settings list. */
const HueCordThemesGroupSetting: SettingsItem = {
	parent: null,
	type: 'route',
	useTitle: () => 'Theme Group',
	unsearchable: true,
	screen: {
		route: RouteNames[Setting.HueCordThemesGroup],
		getComponent: () => HueCordThemesGroupSettingScreen.default,
	},
}

export default HueCordThemesGroupSetting
