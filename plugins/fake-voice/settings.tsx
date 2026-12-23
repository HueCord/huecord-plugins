import Page from '@huecord/components/Page'
import TableRowAssetIcon from '@huecord/components/TableRowAssetIcon'
import { Design } from '@huecord/discord/design'
import { ScrollView } from 'react-native'
import { DefaultSettings, describe } from './voice'
import type { PluginSettingsComponent } from '@huecord/plugins/types'
import type { ComponentProps } from 'react'
import type { Settings } from './voice'

const { Stack, TableRowGroup, TableSwitchRow, Text } = Design

type Props = ComponentProps<PluginSettingsComponent<{ jsonStorage: Settings }>>

export default function SettingsComponent({
    api: { jsonStorage: storage },
}: Props) {
    const settings = { ...DefaultSettings, ...storage.use() }

    return (
        <ScrollView>
            <Page>
                <Stack spacing={16}>
                    <TableRowGroup title="Como os outros veem você">
                        <TableSwitchRow
                            icon={
                                <TableRowAssetIcon name="MicrophoneSlashIcon" />
                            }
                            label="Parecer mutado"
                            subLabel="Mostra o microfone cortado, mas sua voz continua saindo."
                            value={settings.mute || settings.deaf}
                            disabled={settings.deaf}
                            onValueChange={mute => storage.set({ mute })}
                        />
                        <TableSwitchRow
                            icon={
                                <TableRowAssetIcon name="HeadphonesSlashIcon" />
                            }
                            label="Parecer com o áudio desativado"
                            subLabel="Mostra o fone cortado, mas você continua ouvindo todo mundo. Também mostra o microfone cortado."
                            value={settings.deaf}
                            onValueChange={deaf => storage.set({ deaf })}
                        />
                    </TableRowGroup>
                    <Text variant="text-sm/medium" color="text-muted">
                        {describe(settings)}
                    </Text>
                    <Text variant="text-sm/medium" color="text-muted">
                        Funciona na hora, dentro ou fora de uma chamada, e fica
                        ligado até você desligar aqui.
                    </Text>
                </Stack>
            </Page>
        </ScrollView>
    )
}
