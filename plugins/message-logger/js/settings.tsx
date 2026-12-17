import Page from '@huecord/components/Page'
import TableRowAssetIcon from '@huecord/components/TableRowAssetIcon'
import { Design } from '@huecord/discord/design'
import { ScrollView } from 'react-native'
import { DefaultSettings } from './shared'
import type { PluginSettingsComponent } from '@huecord/plugins/types'
import type { ComponentProps } from 'react'
import type { Settings } from './shared'

const { Stack, TableRowGroup, TableSwitchRow } = Design

type Props = ComponentProps<PluginSettingsComponent<{ jsonStorage: Settings }>>

export default function SettingsComponent({
    api: { jsonStorage: storage },
}: Props) {
    const setting = <K extends keyof Settings>(key: K): Settings[K] =>
        storage.use(x => key in x)?.[key] ?? DefaultSettings[key]

    const logDeletes = setting('logDeletes')
    const logEdits = setting('logEdits')
    const ignoreSelf = setting('ignoreSelf')
    const ignoreBots = setting('ignoreBots')

    return (
        <Page>
            <ScrollView>
                <Stack spacing={24}>
                    <TableRowGroup title="Registrar">
                        <TableSwitchRow
                            icon={<TableRowAssetIcon name="TrashIcon" />}
                            label="Mensagens excluídas"
                            subLabel="Mantém no chat as mensagens e anexos excluídos, e os anexos removidos de mensagens editadas."
                            value={logDeletes}
                            onValueChange={logDeletes =>
                                storage.set({ logDeletes })
                            }
                        />
                        <TableSwitchRow
                            icon={<TableRowAssetIcon name="PencilIcon" />}
                            label="Edições"
                            subLabel="Mostra as versões anteriores de mensagens editadas."
                            value={logEdits}
                            onValueChange={logEdits =>
                                storage.set({ logEdits })
                            }
                        />
                    </TableRowGroup>
                    <TableRowGroup title="Ignorar">
                        <TableSwitchRow
                            icon={<TableRowAssetIcon name="UserIcon" />}
                            label="Suas mensagens"
                            value={ignoreSelf}
                            onValueChange={ignoreSelf =>
                                storage.set({ ignoreSelf })
                            }
                        />
                        <TableSwitchRow
                            icon={<TableRowAssetIcon name="RobotIcon" />}
                            label="Bots"
                            value={ignoreBots}
                            onValueChange={ignoreBots =>
                                storage.set({ ignoreBots })
                            }
                        />
                    </TableRowGroup>
                </Stack>
            </ScrollView>
        </Page>
    )
}
