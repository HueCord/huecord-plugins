import Page from '@huecord/components/Page'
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
    const { enabled, cleanOnCopy } = { ...DefaultSettings, ...storage.use() }

    return (
        <Page>
            <TableRowGroup>
                <TableSwitchRow
                    label="Ativado"
                    value={enabled}
                    onValueChange={enabled => storage.set({ enabled })}
                />
                <TableSwitchRow
                    label="Limpar links copiados"
                    value={cleanOnCopy}
                    onValueChange={cleanOnCopy => storage.set({ cleanOnCopy })}
                />
            </TableRowGroup>
        </Page>
    )
}
