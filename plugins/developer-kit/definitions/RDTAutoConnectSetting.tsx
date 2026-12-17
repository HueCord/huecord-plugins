import TableRowAssetIcon from '@huecord/components/TableRowAssetIcon'
import { api } from '..'
import { Setting } from '../constants'
import { RDTContext } from '../react-devtools'
import type { SettingsItem } from '@huecord/discord/modules/settings'

const RDTAutoConnectSetting: SettingsItem = {
    parent: Setting.HueCordDeveloper,
    IconComponent: () => <TableRowAssetIcon name="LinkIcon" />,
    useTitle: () => 'Conectar ao React DevTools automaticamente',
    useDescription: () =>
        'Conecta ao React DevTools automaticamente ao iniciar.',
    usePredicate: () => RDTContext.active,
    useValue: () =>
        api.jsonStorage.use(s => s.reactDevTools?.autoConnect !== undefined)!
            .reactDevTools.autoConnect,
    onValueChange: v => {
        api.jsonStorage.set({ reactDevTools: { autoConnect: v } })
    },
    type: 'toggle',
}

export default RDTAutoConnectSetting
