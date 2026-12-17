import { RouteNames, Setting } from '../constants'
import * as HueCordThemesBackgroundSettingScreen from '../screens/HueCordThemesBackgroundSettingScreen'
import type { SettingsItem } from '@huecord/discord/modules/settings'

const HueCordThemesBackgroundSetting: SettingsItem = {
    parent: null,
    type: 'route',
    useTitle: () => 'Plano de fundo',
    unsearchable: true,
    screen: {
        route: RouteNames[Setting.HueCordThemesBackground],
        getComponent: () => HueCordThemesBackgroundSettingScreen.default,
    },
}

export default HueCordThemesBackgroundSetting
