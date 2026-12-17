import { RouteNames, Setting } from '../constants'
import * as HueCordThemesGroupSettingScreen from '../screens/HueCordThemesGroupSettingScreen'
import type { SettingsItem } from '@huecord/discord/modules/settings'

const HueCordThemesGroupSetting: SettingsItem = {
    parent: null,
    type: 'route',
    useTitle: () => 'Grupo de temas',
    unsearchable: true,
    screen: {
        route: RouteNames[Setting.HueCordThemesGroup],
        getComponent: () => HueCordThemesGroupSettingScreen.default,
    },
}

export default HueCordThemesGroupSetting
