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
                    label="Only show usernames"
                    subLabel="Replace the display name with the username instead of adding it."
                    value={onlyUsername}
                    onValueChange={onlyUsername =>
                        storage.set({ onlyUsername })
                    }
                />
            </TableRowGroup>
        </Page>
    )
}
