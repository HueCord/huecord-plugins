import Page from '@huecord/components/Page'
import TableRowAssetIcon from '@huecord/components/TableRowAssetIcon'
import { Design } from '@huecord/discord/design'
import { ScrollView } from 'react-native'
import { DefaultSettings, MaxReactionsLimit } from './shared'
import type { PluginSettingsComponent } from '@huecord/plugins/types'
import type { ComponentProps } from 'react'
import type { Settings } from './shared'

const { Slider, Stack, TableRow, TableRowGroup, Text } = Design

type Props = ComponentProps<PluginSettingsComponent<{ jsonStorage: Settings }>>

export default function SettingsComponent({
    api: { jsonStorage: storage },
}: Props) {
    const maxReactions =
        storage.use(x => 'maxReactions' in x)?.maxReactions ??
        DefaultSettings.maxReactions

    return (
        <Page>
            <ScrollView>
                <Stack spacing={24}>
                    <TableRowGroup title="Busca">
                        <TableRow
                            icon={<TableRowAssetIcon name="ReactionIcon" />}
                            label="Máximo de reações"
                            trailing={
                                <Text
                                    variant="text-sm/medium"
                                    color="text-muted"
                                >
                                    {maxReactions === MaxReactionsLimit
                                        ? 'Todas'
                                        : maxReactions}
                                </Text>
                            }
                            subLabel={
                                <Stack spacing={8}>
                                    <Text
                                        variant="text-xs/medium"
                                        color="text-muted"
                                    >
                                        Mensagens com mais reações diferentes do
                                        que isso não serão buscadas.
                                    </Text>
                                    <Slider
                                        step={1}
                                        minimumValue={1}
                                        maximumValue={MaxReactionsLimit}
                                        value={maxReactions}
                                        onValueChange={maxReactions =>
                                            storage.set({ maxReactions })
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
