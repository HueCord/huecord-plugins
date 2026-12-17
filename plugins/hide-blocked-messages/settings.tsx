import Page from '@huecord/components/Page'
import TableRowAssetIcon from '@huecord/components/TableRowAssetIcon'
import { Design } from '@huecord/discord/design'
import type { PluginSettingsComponent } from '@huecord/plugins/types'
import type { ComponentProps } from 'react'
import type { Settings } from '.'

const { TableRowGroup, TableSwitchRow } = Design

type SettingComponentProps = ComponentProps<
    PluginSettingsComponent<{ jsonStorage: Settings }>
>

export default function SettingsComponent({
    api: { jsonStorage: storage },
}: SettingComponentProps) {
    const { blocked, ignored, replies, typing } = storage.use()!

    return (
        <Page>
            <TableRowGroup>
                <TableSwitchRow
                    icon={<TableRowAssetIcon name="DenyIcon" />}
                    label="Ocultar mensagens bloqueadas"
                    value={blocked ?? true}
                    onValueChange={blocked => storage.set({ blocked })}
                />
                <TableSwitchRow
                    icon={<TableRowAssetIcon name="EyeSlashIcon" />}
                    label="Ocultar mensagens ignoradas"
                    value={ignored ?? true}
                    onValueChange={ignored => storage.set({ ignored })}
                />
                <TableSwitchRow
                    icon={<TableRowAssetIcon name="ArrowAngleLeftUpIcon" />}
                    label="Ocultar respostas"
                    subLabel="Oculta mensagens que respondem a usuários bloqueados ou ignorados."
                    value={replies ?? true}
                    onValueChange={replies => storage.set({ replies })}
                />
                <TableSwitchRow
                    icon={<TableRowAssetIcon name="KeyboardIcon" />}
                    label="Ocultar digitação"
                    subLabel="Oculta usuários bloqueados ou ignorados do indicador de digitação."
                    value={typing ?? true}
                    onValueChange={typing => storage.set({ typing })}
                />
            </TableRowGroup>
        </Page>
    )
}
