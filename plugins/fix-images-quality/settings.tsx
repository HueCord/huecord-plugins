import Page from '@huecord/components/Page'
import TableRowAssetIcon from '@huecord/components/TableRowAssetIcon'
import { Design } from '@huecord/discord/design'
import { DefaultSettings } from './quality'
import type { PluginSettingsComponent } from '@huecord/plugins/types'
import type { ComponentProps } from 'react'
import type { Settings } from './quality'

const { TableRowGroup, TableSwitchRow } = Design

type Props = ComponentProps<PluginSettingsComponent<{ jsonStorage: Settings }>>

export default function SettingsComponent({
    api: { jsonStorage: storage },
}: Props) {
    const { wifiOnly, lossless } = { ...DefaultSettings, ...storage.use() }

    return (
        <Page>
            <TableRowGroup>
                <TableSwitchRow
                    icon={<TableRowAssetIcon name="ImageSparkleIcon" />}
                    label="Sem compressão"
                    subLabel="Pede as imagens sem perda de qualidade. Gasta mais internet."
                    value={lossless}
                    onValueChange={lossless => storage.set({ lossless })}
                />
                <TableSwitchRow
                    icon={<TableRowAssetIcon name="MobilePhoneIcon" />}
                    label="Só no Wi-Fi"
                    subLabel="Nos dados móveis, as imagens continuam no tamanho normal do Discord."
                    value={wifiOnly}
                    onValueChange={wifiOnly => storage.set({ wifiOnly })}
                />
            </TableRowGroup>
        </Page>
    )
}
