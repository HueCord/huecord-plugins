import { TableRowAssetIcon } from '@huecord/components'
import { RouteNames, Setting } from '../constants'
import * as HueCordThemesBrowseSettingScreen from '../screens/HueCordThemesBrowseSettingScreen'
import type { SettingsItem } from '@huecord/discord/modules/settings'

/** Repository theme plugins page. Opened from Themes screen; omitted from main settings list. */
const HueCordThemesBrowseSetting: SettingsItem = {
	parent: null,
	type: 'route',
	IconComponent: () => <TableRowAssetIcon name="PlusMediumIcon" />,
	useTitle: () => 'Browse Themes',
	screen: {
		route: RouteNames[Setting.HueCordThemesBrowse],
		getComponent: () => HueCordThemesBrowseSettingScreen.default,
	},
}

export default HueCordThemesBrowseSetting
