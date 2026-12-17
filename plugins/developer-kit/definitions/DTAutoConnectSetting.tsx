import TableRowAssetIcon from '@huecord/components/TableRowAssetIcon'
import { api } from '..'
import { Setting } from '../constants'
import type { SettingsItem } from '@huecord/discord/modules/settings'

const DTAutoConnectSetting: SettingsItem = {
    parent: Setting.HueCordDeveloper,
    IconComponent: () => <TableRowAssetIcon name="LinkIcon" />,
    useTitle: () => 'Conectar ao DevTools automaticamente',
    useDescription: () => 'Conecta ao DevTools automaticamente ao iniciar.',
    useValue: () =>
        api.jsonStorage.use(s => s.devTools?.autoConnect !== undefined)!
            .devTools.autoConnect,
    onValueChange: v => {
        api.jsonStorage.set({ devTools: { autoConnect: v } })
    },
    type: 'toggle',
}

export default DTAutoConnectSetting
