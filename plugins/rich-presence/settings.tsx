import Page from '@huecord/components/Page'
import TableRowAssetIcon from '@huecord/components/TableRowAssetIcon'
import { Tokens } from '@huecord/discord/common/tokens'
import { Design } from '@huecord/discord/design'
import { lookupModule } from '@huecord/modules/finders'
import { withProps } from '@huecord/modules/finders/filters'
import { useSyncExternalStore } from 'react'
import { Image, ScrollView, View } from 'react-native'
import {
    ActivityTypes,
    DefaultSettings,
    MaxButtonLabel,
    MaxText,
    showsTime,
} from './activity'
import { previewUrl } from './assets'
import { lazyStyles } from './styles'
import { visibilityProblems } from './visibility'
import type { PluginSettingsComponent } from '@huecord/plugins/types'
import type { ComponentProps } from 'react'
import type { ActivityButton, ActivityType, Settings, Timer } from './activity'
import type { ImageProblem, ResolvedImage } from './assets'
import type { Presence, PresenceImages } from './presence'
import type { VisibilityProblem } from './visibility'

const {
    Button,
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

const MaxImageField = 8192

const NoImages: PresenceImages = { large: {}, small: {} }

const ImageProblemText: Record<ImageProblem, string> = {
    invalid:
        'Isso não é um link de imagem. Copie o link da imagem e cole aqui.',
    data: 'Essa imagem foi copiada inteira, não o link dela. Abra a imagem e copie o link.',
    'too-long':
        'O link dessa imagem é longo demais para o Discord. Envie a imagem num chat e use o link de lá.',
    'no-image':
        'Não achei nenhuma imagem nesse link. Abra a imagem e copie o link dela.',
    failed: 'O Discord não carregou essa imagem agora. O HueCord vai tentar de novo sozinho.',
}

let presence: Presence | undefined

export function setPresence(next: Presence | undefined) {
    presence = next
}

const subscribeImages = (listener: () => void) =>
    presence?.subscribe(listener) ?? (() => {})

const currentImages = () => presence?.images() ?? NoImages

const Timers: [Timer, string][] = [
    ['open', 'Desde que ligou'],
    ['none', 'Parado em 0:00'],
]

const useStyles = lazyStyles(() =>
    Design.createStyles({
        preview: { flexDirection: 'row', gap: 12, alignItems: 'center' },
        image: {
            width: 64,
            height: 64,
            borderRadius: 12,
            backgroundColor: Tokens.default.colors.BACKGROUND_MOD_SUBTLE,
        },
        texts: { flex: 1, gap: 2 },
    }),
)

function Preview({
    settings,
    image,
}: {
    settings: Settings
    image: ResolvedImage
}) {
    const styles = useStyles()
    const typeLabel =
        ActivityTypes.find(([type]) => type === settings.type)?.[1] ?? 'Jogando'
    const name = settings.name.trim()

    return (
        <Card>
            <Stack spacing={8}>
                <Text variant="text-xs/semibold" color="text-muted">
                    PRÉVIA
                </Text>
                <View style={styles.preview}>
                    {image.key ? (
                        <Image
                            source={{ uri: previewUrl(image.key) }}
                            style={styles.image}
                        />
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

interface DiscordSetting<T> {
    useSetting(): T
    updateSetting(value: T): unknown
}

interface DiscordSettings {
    ShowCurrentGame: DiscordSetting<boolean>
    StatusSetting: DiscordSetting<string>
}

const ProblemText: Record<VisibilityProblem, string> = {
    share: 'O compartilhamento de atividade do Discord está desligado, então os outros não veem o seu Rich Presence. Só você vê.',
    invisible:
        'Você está invisível, então o Discord não mostra nenhuma atividade para os outros.',
}

function Visibility({
    settings,
    discord,
}: {
    settings: Settings
    discord: DiscordSettings
}) {
    const showCurrentGame = discord.ShowCurrentGame.useSetting()
    const status = discord.StatusSetting.useSetting()
    const problems = visibilityProblems({
        enabled: settings.enabled && !!settings.name.trim(),
        showCurrentGame: showCurrentGame !== false,
        status: String(status),
    })
    if (!problems.length) return null

    return (
        <Card>
            <Stack spacing={12}>
                {problems.map(problem => (
                    <Text
                        key={problem}
                        variant="text-sm/medium"
                        color="text-feedback-warning"
                    >
                        {ProblemText[problem]}
                    </Text>
                ))}
                {problems.includes('share') && (
                    <Button
                        size="md"
                        variant="primary"
                        text="Ligar compartilhamento de atividade"
                        onPress={() =>
                            discord.ShowCurrentGame.updateSetting(true)
                        }
                    />
                )}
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

function ImageProblemNote({ image }: { image: ResolvedImage }) {
    if (!image.problem) return null
    return (
        <Text variant="text-sm/medium" color="text-feedback-warning">
            {ImageProblemText[image.problem]}
        </Text>
    )
}

export default function SettingsComponent({
    api: { jsonStorage: storage },
}: Props) {
    const settings = { ...DefaultSettings, ...storage.use() }
    const [discord] = lookupModule(
        withProps<DiscordSettings>('ShowCurrentGame', 'StatusSetting'),
    )
    const buttons = [0, 1].map(
        index => settings.buttons[index] ?? { label: '', url: '' },
    )
    const images = useSyncExternalStore(subscribeImages, currentImages)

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
                    <Preview settings={settings} image={images.large} />
                    {discord && (
                        <Visibility settings={settings} discord={discord} />
                    )}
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
                    {showsTime(settings.type) && (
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
                    )}
                    <Text variant="text-sm/medium" color="text-muted">
                        {showsTime(settings.type)
                            ? 'O Discord sempre mostra um tempo neste tipo. Para não aparecer nenhum, escolha o tipo "Competindo em".'
                            : 'Neste tipo o Discord não mostra tempo.'}
                    </Text>
                    <Stack spacing={12}>
                        <Text variant="heading-md/semibold">Imagens</Text>
                        <Text variant="text-sm/medium" color="text-muted">
                            Cole o link de qualquer imagem: do chat do Discord,
                            do Imgur, do ImgBB, do Google ou de outro site. O
                            HueCord limpa o link sozinho.
                        </Text>
                        <Field
                            label="Imagem grande"
                            placeholder="https://..."
                            value={settings.largeImage}
                            max={MaxImageField}
                            onChange={largeImage => storage.set({ largeImage })}
                        />
                        <ImageProblemNote image={images.large} />
                        <Field
                            label="Texto da imagem grande"
                            value={settings.largeText}
                            onChange={largeText => storage.set({ largeText })}
                        />
                        <Field
                            label="Imagem pequena"
                            placeholder="https://..."
                            value={settings.smallImage}
                            max={MaxImageField}
                            onChange={smallImage => storage.set({ smallImage })}
                        />
                        <ImageProblemNote image={images.small} />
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
