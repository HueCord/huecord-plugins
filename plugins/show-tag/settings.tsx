import Page from '@huecord/components/Page'
import TableRowAssetIcon from '@huecord/components/TableRowAssetIcon'
import { Design } from '@huecord/discord/design'
import { DefaultSettings } from './shared'
import type { PluginSettingsComponent } from '@huecord/plugins/types'
import type { ComponentProps } from 'react'
import type { Settings } from './shared'

const { TableRowGroup, TableSwitchRow } = Design

type SettingComponentProps = ComponentProps<
    PluginSettingsComponent<{ jsonStorage: Settings }>
>

export default function SettingsComponent({
    api: { jsonStorage: storage },
}: SettingComponentProps) {
    const { onlyUsername } = { ...DefaultSettings, ...storage.use() }

    return (
        <Page>
            <TableRowGroup>
                <TableSwitchRow
                    icon={<TableRowAssetIcon name="AtIcon" />}
                    label="Mostrar só nomes de usuário"
                    subLabel="Substitui o nome exibido pelo nome de usuário em vez de adicioná-lo."
                    value={onlyUsername}
                    onValueChange={onlyUsername =>
                        storage.set({ onlyUsername })
                    }
                />
            </TableRowGroup>
        </Page>
    )
}
