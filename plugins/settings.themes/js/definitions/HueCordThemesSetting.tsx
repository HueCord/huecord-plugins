import TableRowAssetIcon from '@huecord/components/TableRowAssetIcon'
import { RouteNames, Setting } from '../constants'
import * as HueCordThemesSettingScreen from '../screens/HueCordThemesSettingScreen'
import type { SettingsItem } from '@huecord/discord/modules/settings'

const HueCordThemesSetting: SettingsItem = {
    parent: null,
    type: 'route',
    IconComponent: () => <TableRowAssetIcon name="PaintPaletteIcon" />,
    useTitle: () => 'Themes',
    screen: {
        route: RouteNames[Setting.HueCordThemes],
        getComponent: () => HueCordThemesSettingScreen.default,
    },
}

export default HueCordThemesSetting
