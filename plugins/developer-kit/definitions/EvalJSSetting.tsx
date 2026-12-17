import { TableRowAssetIcon } from '@huecord/components'
import { RouteNames, Setting } from '../constants'
import EvalJSSettingScreen from '../screens/EvalJSSettingScreen'
import type { SettingsItem } from '@huecord/discord/modules/settings'

const EvalJSSetting: SettingsItem = {
    parent: Setting.HueCordDeveloper,
    type: 'route',
    IconComponent: () => <TableRowAssetIcon name="FileIcon" />,
    useTitle: () => 'Executar JavaScript',
    useDescription: () => 'Executa um trecho de código JavaScript.',
    screen: {
        route: RouteNames[Setting.EvalJS],
        getComponent: () => EvalJSSettingScreen,
    },
}

export default EvalJSSetting
