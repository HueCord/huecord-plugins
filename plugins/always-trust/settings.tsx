import Page from '@huecord/components/Page'
import TableRowAssetIcon from '@huecord/components/TableRowAssetIcon'
import { Design } from '@huecord/discord/design'
import { DefaultSettings } from './decisions'
import type { PluginSettingsComponent } from '@huecord/plugins/types'
import type { ComponentProps } from 'react'
import type { Settings } from './decisions'

const { TableRowGroup, TableSwitchRow } = Design

type Props = ComponentProps<PluginSettingsComponent<{ jsonStorage: Settings }>>

export default function SettingsComponent({
    api: { jsonStorage: storage },
}: Props) {
    const { links, appLinks, files } = { ...DefaultSettings, ...storage.use() }

    return (
        <Page>
            <TableRowGroup>
                <TableSwitchRow
                    icon={<TableRowAssetIcon name="LinkIcon" />}
                    label="Abrir links direto"
                    subLabel="Tira o aviso de que você está saindo do Discord."
                    value={links}
                    onValueChange={links => storage.set({ links })}
                />
                <TableSwitchRow
                    icon={<TableRowAssetIcon name="AppsIcon" />}
                    label="Abrir links de apps direto"
                    subLabel="Também abre sem perguntar links que levam para outros aplicativos."
                    value={appLinks}
                    disabled={!links}
                    onValueChange={appLinks => storage.set({ appLinks })}
                />
                <TableSwitchRow
                    icon={<TableRowAssetIcon name="FileWarningIcon" />}
                    label="Tirar aviso de arquivo suspeito"
                    subLabel="Baixa arquivos como .exe e .apk sem o alerta de segurança."
                    value={files}
                    onValueChange={files => storage.set({ files })}
                />
            </TableRowGroup>
        </Page>
    )
}
