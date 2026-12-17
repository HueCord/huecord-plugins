import TableRowAssetIcon from '@huecord/components/TableRowAssetIcon'
import { RouteNames, Setting } from '../constants'
import TestErrorBoundarySettingScreen from '../screens/TestErrorBoundarySettingScreen'
import type { SettingsItem } from '@huecord/discord/modules/settings'

const TestErrorBoundarySetting: SettingsItem = {
    parent: Setting.HueCordDeveloper,
    type: 'route',
    variant: 'danger',
    IconComponent: () => (
        <TableRowAssetIcon name="ScreenXIcon" variant="danger" />
    ),
    useTitle: () => 'Testar ErrorBoundary',
    screen: {
        route: RouteNames[Setting.TestErrorBoundary],
        getComponent: () => TestErrorBoundarySettingScreen,
    },
}

export default TestErrorBoundarySetting
