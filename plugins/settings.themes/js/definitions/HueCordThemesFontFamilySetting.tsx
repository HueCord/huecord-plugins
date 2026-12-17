import { RouteNames, Setting } from '../constants'
import * as HueCordThemesFontFamilySettingScreen from '../screens/HueCordThemesFontFamilySettingScreen'
import type { SettingsItem } from '@huecord/discord/modules/settings'

const HueCordThemesFontFamilySetting: SettingsItem = {
    parent: null,
    type: 'route',
    useTitle: () => 'Família de fontes',
    unsearchable: true,
    screen: {
        route: RouteNames[Setting.HueCordThemesFontFamily],
        getComponent: () => HueCordThemesFontFamilySettingScreen.default,
    },
}

export default HueCordThemesFontFamilySetting
