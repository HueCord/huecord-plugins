import { getAssetIdByName } from '@huecord/assets'
import Page from '@huecord/components/Page'
import TableRowAssetIcon from '@huecord/components/TableRowAssetIcon'
import { Design } from '@huecord/discord/design'
import { ScrollView, View } from 'react-native'
import {
    DefaultSettings,
    IntervalOptions,
    MaxTextLength,
    newPhrase,
} from './rotation'
import type { PluginSettingsComponent } from '@huecord/plugins/types'
import type { ComponentProps } from 'react'
import type { Order, Phrase, Settings } from './rotation'

const {
    Button,
    IconButton,
    Stack,
    TableRadioGroup,
    TableRadioRow,
    TableRowGroup,
    TableSwitchRow,
    Text,
    TextInput,
} = Design

type Props = ComponentProps<PluginSettingsComponent<{ jsonStorage: Settings }>>

const Orders: [Order, string][] = [
    ['sequential', 'Em sequência'],
    ['random', 'Aleatória'],
]

export default function SettingsComponent({
    api: { jsonStorage: storage },
}: Props) {
    const settings = { ...DefaultSettings, ...storage.use() }

    const setPhrases = (phrases: Phrase[]) =>
        storage.set({ ...settings, phrases }, true)

    const updatePhrase = (id: string, change: Partial<Phrase>) =>
        setPhrases(
            settings.phrases.map(phrase =>
                phrase.id === id ? { ...phrase, ...change } : phrase,
            ),
        )

    return (
        <ScrollView keyboardShouldPersistTaps="handled">
            <Page>
                <Stack spacing={24}>
                    <TableRowGroup title="Rotação">
                        <TableSwitchRow
                            icon={<TableRowAssetIcon name="PauseIcon" />}
                            label="Pausar"
                            subLabel="Para de trocar o status sem apagar as frases."
                            value={settings.paused}
                            onValueChange={paused => storage.set({ paused })}
                        />
                    </TableRowGroup>
                    <TableRadioGroup
                        title="Trocar a cada"
                        value={settings.intervalMinutes}
                        onChange={(intervalMinutes: number) =>
                            storage.set({ intervalMinutes })
                        }
                    >
                        {IntervalOptions.map(minutes => (
                            <TableRadioRow
                                key={minutes}
                                label={`${minutes} minutos`}
                                value={minutes}
                            />
                        ))}
                    </TableRadioGroup>
                    <TableRadioGroup
                        title="Ordem"
                        value={settings.order}
                        onChange={(order: Order) => storage.set({ order })}
                    >
                        {Orders.map(([order, label]) => (
                            <TableRadioRow
                                key={order}
                                label={label}
                                value={order}
                            />
                        ))}
                    </TableRadioGroup>
                    <Stack spacing={12}>
                        <Text variant="heading-md/semibold">Frases</Text>
                        <Text variant="text-sm/medium" color="text-muted">
                            O status só troca enquanto o HueCord está aberto.
                            Use um emoji comum no primeiro campo, se quiser.
                        </Text>
                        {settings.phrases.map(phrase => (
                            <Stack
                                key={phrase.id}
                                direction="horizontal"
                                spacing={8}
                                style={{ alignItems: 'center' }}
                            >
                                <View style={{ width: 72 }}>
                                    <TextInput
                                        placeholder="😀"
                                        defaultValue={phrase.emoji}
                                        maxLength={16}
                                        onChange={emoji =>
                                            updatePhrase(phrase.id, { emoji })
                                        }
                                    />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <TextInput
                                        placeholder="Escreva a frase"
                                        defaultValue={phrase.text}
                                        maxLength={MaxTextLength}
                                        onChange={text =>
                                            updatePhrase(phrase.id, { text })
                                        }
                                    />
                                </View>
                                <IconButton
                                    size="sm"
                                    variant="secondary"
                                    icon={getAssetIdByName('TrashIcon')!}
                                    label="Apagar frase"
                                    onPress={() =>
                                        setPhrases(
                                            settings.phrases.filter(
                                                ({ id }) => id !== phrase.id,
                                            ),
                                        )
                                    }
                                />
                            </Stack>
                        ))}
                        <Button
                            size="md"
                            variant="primary"
                            icon={getAssetIdByName('PlusMediumIcon')}
                            text="Adicionar frase"
                            onPress={() =>
                                setPhrases([...settings.phrases, newPhrase()])
                            }
                        />
                    </Stack>
                </Stack>
            </Page>
        </ScrollView>
    )
}
