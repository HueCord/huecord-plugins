import { TableRowAssetIcon } from '@huecord/components'
import { RouteNames, Setting } from '../constants'
import * as HueCordThemesBrowseSettingScreen from '../screens/HueCordThemesBrowseSettingScreen'
import type { SettingsItem } from '@huecord/discord/modules/settings'

const HueCordThemesBrowseSetting: SettingsItem = {
    parent: null,
    type: 'route',
    IconComponent: () => <TableRowAssetIcon name="PlusMediumIcon" />,
    useTitle: () => 'Explorar temas',
    screen: {
        route: RouteNames[Setting.HueCordThemesBrowse],
        getComponent: () => HueCordThemesBrowseSettingScreen.default,
    },
}

export default HueCordThemesBrowseSetting
