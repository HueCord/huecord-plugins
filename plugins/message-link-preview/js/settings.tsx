import Page from '@huecord/components/Page'
import TableRowAssetIcon from '@huecord/components/TableRowAssetIcon'
import { Design } from '@huecord/discord/design'
import { ScrollView } from 'react-native'
import { DefaultSettings, MaxHeightRange, MaxPreviewsLimit } from './shared'
import type { PluginSettingsComponent } from '@huecord/plugins/types'
import type { ComponentProps } from 'react'
import type { Settings } from './shared'

const { Slider, Stack, TableRow, TableRowGroup, TableSwitchRow, Text } = Design

type Props = ComponentProps<PluginSettingsComponent<{ jsonStorage: Settings }>>

export default function SettingsComponent({
    api: { jsonStorage: storage },
}: Props) {
    const maxPreviews =
        storage.use(x => 'maxPreviews' in x)?.maxPreviews ??
        DefaultSettings.maxPreviews
    const maxHeight =
        storage.use(x => 'maxHeight' in x)?.maxHeight ??
        DefaultSettings.maxHeight
    const interactive =
        storage.use(x => 'interactive' in x)?.interactive ??
        DefaultSettings.interactive

    return (
        <Page>
            <ScrollView>
                <Stack spacing={24}>
                    <TableRowGroup>
                        <TableSwitchRow
                            icon={
                                <TableRowAssetIcon name="HandRequestSpeakIcon" />
                            }
                            label="Prévias interativas"
                            subLabel="Toque, segure e reaja às mensagens vinculadas como em qualquer outra mensagem."
                            value={interactive}
                            onValueChange={interactive =>
                                storage.set({ interactive })
                            }
                        />
                    </TableRowGroup>
                    <TableRowGroup title="Prévias">
                        <TableRow
                            icon={<TableRowAssetIcon name="ChatIcon" />}
                            label="Prévias por mensagem"
                            trailing={
                                <Text
                                    variant="text-sm/medium"
                                    color="text-muted"
                                >
                                    {maxPreviews}
                                </Text>
                            }
                            subLabel={
                                <Stack spacing={8}>
                                    <Text
                                        variant="text-xs/medium"
                                        color="text-muted"
                                    >
                                        Só os primeiros links de uma mensagem
                                        ganham prévia.
                                    </Text>
                                    <Slider
                                        step={1}
                                        minimumValue={1}
                                        maximumValue={MaxPreviewsLimit}
                                        value={maxPreviews}
                                        onValueChange={maxPreviews =>
                                            storage.set({ maxPreviews })
                                        }
                                    />
                                </Stack>
                            }
                        />
                        <TableRow
                            icon={<TableRowAssetIcon name="ArrowsUpDownIcon" />}
                            label="Altura máxima"
                            trailing={
                                <Text
                                    variant="text-sm/medium"
                                    color="text-muted"
                                >
                                    {maxHeight}dp
                                </Text>
                            }
                            subLabel={
                                <Stack spacing={8}>
                                    <Text
                                        variant="text-xs/medium"
                                        color="text-muted"
                                    >
                                        Mensagens mais altas desaparecem
                                        gradualmente na parte de baixo.
                                    </Text>
                                    <Slider
                                        step={MaxHeightRange.step}
                                        minimumValue={MaxHeightRange.min}
                                        maximumValue={MaxHeightRange.max}
                                        value={maxHeight}
                                        onValueChange={maxHeight =>
                                            storage.set({ maxHeight })
                                        }
                                    />
                                </Stack>
                            }
                        />
                    </TableRowGroup>
                </Stack>
            </ScrollView>
        </Page>
    )
}
