import { DevToolsClient } from '@revenge-mod/devtools-client'
import TableRowAssetIcon from '@huecord/components/TableRowAssetIcon'
import { Setting } from '../constants'
import { connect, useIsConnected } from '../devtools'
import type { SettingsItem } from '@huecord/discord/modules/settings'

const DTConnectSetting: SettingsItem = {
    parent: Setting.HueCordDeveloper,
    IconComponent: () => <TableRowAssetIcon name="LinkIcon" />,
    useTitle: () => 'Conectar ao DevTools',
    useDescription: () => `Versão: ${DevToolsClient.version}`,
    usePredicate: () => !useIsConnected(),
    onPress: connect,
    type: 'pressable',
}

export default DTConnectSetting
