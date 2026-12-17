import TableRowAssetIcon from '@huecord/components/TableRowAssetIcon'
import { Setting } from '../constants'
import { connect, RDTContext, useIsConnected } from '../react-devtools'
import type { SettingsItem } from '@huecord/discord/modules/settings'

const RDTConnectSetting: SettingsItem = {
    parent: Setting.HueCordDeveloper,
    IconComponent: () => <TableRowAssetIcon name="LinkIcon" />,
    useTitle: () => 'Conectar ao React DevTools',
    useDescription: () => `Versão: ${globalThis.__REACT_DEVTOOLS__?.version}`,
    usePredicate: () => !useIsConnected() && RDTContext.active,
    onPress: connect,
    type: 'pressable',
}

export default RDTConnectSetting
