import TableRowAssetIcon from '@huecord/components/TableRowAssetIcon'
import { RouteNames, Setting } from '../constants'
import type { SettingsItem } from '@huecord/discord/modules/settings'

const AssetBrowserSetting: SettingsItem = {
    parent: Setting.HueCordDeveloper,
    type: 'route',
    IconComponent: () => <TableRowAssetIcon name="ImageIcon" />,
    useTitle: () => 'Navegador de recursos',
    screen: {
        route: RouteNames[Setting.AssetBrowser],
        getComponent: () =>
            require('../screens/AssetBrowserSettingScreen').default,
    },
}

export default AssetBrowserSetting
