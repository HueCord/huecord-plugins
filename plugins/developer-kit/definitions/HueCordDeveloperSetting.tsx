import TableRowAssetIcon from '@huecord/components/TableRowAssetIcon'
import { RouteNames, Setting } from '../constants'
import type { SettingsItem } from '@huecord/discord/modules/settings'

const HueCordDeveloperSetting: SettingsItem = {
    parent: null,
    type: 'route',
    IconComponent: () => <TableRowAssetIcon name="WrenchIcon" />,
    useTitle: () => 'Desenvolvedor',
    screen: {
        route: RouteNames[Setting.HueCordDeveloper],
        getComponent: () =>
            require('../screens/HueCordDeveloperSettingScreen').default,
    },
}

export default HueCordDeveloperSetting
