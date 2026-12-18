import Page from '@huecord/components/Page'
import TableRowAssetIcon from '@huecord/components/TableRowAssetIcon'
import { Tokens } from '@huecord/discord/common/tokens'
import { Design } from '@huecord/discord/design'
import { Image, ScrollView, View } from 'react-native'
import {
    ActivityTypes,
    DefaultSettings,
    isAppId,
    MaxButtonLabel,
    MaxText,
} from './activity'
import type { PluginSettingsComponent } from '@huecord/plugins/types'
import type { ComponentProps } from 'react'
import type { ActivityButton, ActivityType, Settings, Timer } from './activity'

const {
    Card,
    Stack,
    TableRadioGroup,
    TableRadioRow,
    TableRowGroup,
    TableSwitchRow,
    Text,
    TextInput,
} = Design

type Props = ComponentProps<PluginSettingsComponent<{ jsonStorage: Settings }>>

const Timers: [Timer, string][] = [
    ['open', 'Desde que ligou'],
    ['none', 'Não mostrar'],
]

const useStyles = Design.createStyles({
    preview: { flexDirection: 'row', gap: 12, alignItems: 'center' },
    image: {
        width: 64,
        height: 64,
        borderRadius: 12,
        backgroundColor: Tokens.default.colors.BACKGROUND_MOD_SUBTLE,
    },
    texts: { flex: 1, gap: 2 },
})

const isLink = (value: string) => /^https?:\/\/\S+$/i.test(value.trim())

function Preview({ settings }: { settings: Settings }) {
    const styles = useStyles()
    const typeLabel =
        ActivityTypes.find(([type]) => type === settings.type)?.[1] ?? 'Jogando'
    const name = settings.name.trim()
    const image = settings.largeImage.trim()

    return (
        <Card>
            <Stack spacing={8}>
                <Text variant="text-xs/semibold" color="text-muted">
                    PRÉVIA
                </Text>
                <View style={styles.preview}>
                    {isLink(image) ? (
                        <Image source={{ uri: image }} style={styles.image} />
                    ) : (
                        <View style={styles.image} />
                    )}
                    <View style={styles.texts}>
                        <Text variant="text-md/semibold" lineClamp={1}>
                            {name ? `${typeLabel} ${name}` : 'Escreva um nome'}
                        </Text>
                        {!!settings.details.trim() && (
                            <Text variant="text-sm/medium" lineClamp={1}>
                                {settings.details.trim()}
                            </Text>
                        )}
                        {!!settings.state.trim() && (
                            <Text
                                variant="text-sm/medium"
                                color="text-muted"
                                lineClamp={1}
                            >
                                {settings.state.trim()}
                            </Text>
                        )}
                    </View>
                </View>
            </Stack>
        </Card>
    )
}

function Field({
    label,
    value,
    placeholder,
    max = MaxText,
    onChange,
}: {
    label: string
    value: string
    placeholder?: string
    max?: number
    onChange(value: string): void
}) {
    return (
        <TextInput
            label={label}
            placeholder={placeholder}
            defaultValue={value}
            maxLength={max}
            onChange={onChange}
        />
    )
}

export default function SettingsComponent({
    api: { jsonStorage: storage },
}: Props) {
    const settings = { ...DefaultSettings, ...storage.use() }
    const buttons = [0, 1].map(
        index => settings.buttons[index] ?? { label: '', url: '' },
    )
    const hasImage = !!(
        settings.largeImage.trim() || settings.smallImage.trim()
    )

    const setButton = (index: number, change: Partial<ActivityButton>) =>
        storage.set({
            buttons: buttons.map((button, i) =>
                i === index ? { ...button, ...change } : button,
            ),
        })

    return (
        <ScrollView keyboardShouldPersistTaps="handled">
            <Page>
                <Stack spacing={24}>
                    <Preview settings={settings} />
                    <TableRowGroup title="Rich Presence">
                        <TableSwitchRow
                            icon={
                                <TableRowAssetIcon name="GameControllerIcon" />
                            }
                            label="Mostrar no perfil"
                            subLabel="Aparece para os outros enquanto o HueCord estiver aberto e conectado."
                            value={settings.enabled}
                            onValueChange={(enabled: boolean) =>
                                storage.set({ enabled })
                            }
                        />
                    </TableRowGroup>
                    <TableRadioGroup
                        title="Tipo"
                        value={settings.type}
                        onChange={(type: ActivityType) => storage.set({ type })}
                    >
                        {ActivityTypes.map(([type, label]) => (
                            <TableRadioRow
                                key={type}
                                label={label}
                                value={type}
                            />
                        ))}
                    </TableRadioGroup>
                    <Stack spacing={12}>
                        <Text variant="heading-md/semibold">Textos</Text>
                        <Field
                            label="Nome"
                            placeholder="Ex.: HueCord"
                            value={settings.name}
                            onChange={name => storage.set({ name })}
                        />
                        <Field
                            label="Primeira linha"
                            placeholder="Ex.: Explorando plugins"
                            value={settings.details}
                            onChange={details => storage.set({ details })}
                        />
                        <Field
                            label="Segunda linha"
                            placeholder="Ex.: No celular"
                            value={settings.state}
                            onChange={state => storage.set({ state })}
                        />
                    </Stack>
                    <TableRadioGroup
                        title="Tempo"
                        value={settings.timer}
                        onChange={(timer: Timer) => storage.set({ timer })}
                    >
                        {Timers.map(([timer, label]) => (
                            <TableRadioRow
                                key={timer}
                                label={label}
                                value={timer}
                            />
                        ))}
                    </TableRadioGroup>
                    <Stack spacing={12}>
                        <Text variant="heading-md/semibold">Imagens</Text>
                        <Text variant="text-sm/medium" color="text-muted">
                            Para mostrar imagens, crie um aplicativo grátis em
                            discord.com/developers e cole o Application ID aqui.
                            Use um link de imagem ou o nome de uma imagem
                            enviada no aplicativo.
                        </Text>
                        <Field
                            label="Application ID"
                            placeholder="Ex.: 1234567890123456789"
                            value={settings.appId}
                            max={20}
                            onChange={appId => storage.set({ appId })}
                        />
                        {hasImage && !isAppId(settings.appId) && (
                            <Text
                                variant="text-sm/medium"
                                color="text-feedback-warning"
                            >
                                Sem um Application ID válido as imagens não
                                aparecem.
                            </Text>
                        )}
                        <Field
                            label="Imagem grande"
                            placeholder="https://... ou nome da imagem"
                            value={settings.largeImage}
                            max={512}
                            onChange={largeImage => storage.set({ largeImage })}
                        />
                        <Field
                            label="Texto da imagem grande"
                            value={settings.largeText}
                            onChange={largeText => storage.set({ largeText })}
                        />
                        <Field
                            label="Imagem pequena"
                            placeholder="https://... ou nome da imagem"
                            value={settings.smallImage}
                            max={512}
                            onChange={smallImage => storage.set({ smallImage })}
                        />
                        <Field
                            label="Texto da imagem pequena"
                            value={settings.smallText}
                            onChange={smallText => storage.set({ smallText })}
                        />
                    </Stack>
                    <Stack spacing={12}>
                        <Text variant="heading-md/semibold">Botões</Text>
                        <Text variant="text-sm/medium" color="text-muted">
                            Até dois botões com link. Os outros conseguem tocar
                            neles; no seu próprio perfil o Discord não deixa.
                        </Text>
                        {buttons.map((button, index) => (
                            <Stack key={index} spacing={8}>
                                <Field
                                    label={`Botão ${index + 1}`}
                                    placeholder="Texto do botão"
                                    value={button.label}
                                    max={MaxButtonLabel}
                                    onChange={label =>
                                        setButton(index, { label })
                                    }
                                />
                                <Field
                                    label={`Link do botão ${index + 1}`}
                                    placeholder="https://..."
                                    value={button.url}
                                    max={512}
                                    onChange={url => setButton(index, { url })}
                                />
                            </Stack>
                        ))}
                    </Stack>
                </Stack>
            </Page>
        </ScrollView>
    )
}
