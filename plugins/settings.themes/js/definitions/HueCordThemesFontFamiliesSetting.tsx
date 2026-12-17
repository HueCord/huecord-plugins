import { RouteNames, Setting } from '../constants'
import * as HueCordThemesFontFamiliesSettingScreen from '../screens/HueCordThemesFontFamiliesSettingScreen'
import type { SettingsItem } from '@huecord/discord/modules/settings'

const HueCordThemesFontFamiliesSetting: SettingsItem = {
    parent: null,
    type: 'route',
    useTitle: () => 'Famílias de fontes',
    unsearchable: true,
    screen: {
        route: RouteNames[Setting.HueCordThemesFontFamilies],
        getComponent: () => HueCordThemesFontFamiliesSettingScreen.default,
    },
}

export default HueCordThemesFontFamiliesSetting
