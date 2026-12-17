import { TableRowAssetIcon } from '@huecord/components'
import Page from '@huecord/components/Page'
import { Design } from '@huecord/discord/design'
import { ScrollView } from 'react-native'
import type { FakeNitroSettingsComponentProps } from '.'

const {
    Slider,
    Stack,
    TableRadioGroup,
    TableRadioRow,
    TableRow,
    TableRowGroup,
    TableSwitchRow,
} = Design

const emojiSizeLadder = [32, 48, 64, 128, 160, 256, 512] as const
const stickerSizeLadder = [32, 64, 128, 160, 256, 512] as const

export function SettingsComponent({ api }: FakeNitroSettingsComponentProps) {
    return (
        <Page>
            <ScrollView>
                <Stack spacing={24}>
                    <EmojisSettings api={api} />
                    <StickersSettings api={api} />
                    <ExpressionsSettings api={api} />
                    <StreamSettings api={api} />
                </Stack>
            </ScrollView>
        </Page>
    )
}

function EmojisSettings({ api }: FakeNitroSettingsComponentProps) {
    const settings = api.jsonStorage.use(x => x.expressions)!.expressions

    return (
        <TableRowGroup title="Emojis" hasIcons>
            <TableSwitchRow
                icon={<TableRowAssetIcon name="LinkIcon" />}
                label="Enviar emojis personalizados"
                subLabel="Transforma emojis indisponíveis em links ao enviar mensagens."
                value={settings.emojis.size > 0}
                onValueChange={enabled =>
                    api.jsonStorage.set({
                        expressions: {
                            emojis: { size: enabled ? 48 : 0 },
                        },
                    })
                }
            />
            <TableSwitchRow
                icon={<TableRowAssetIcon name="ReactionIcon" />}
                label="Transformar links de emojis"
                subLabel="Mostra links de emojis como emojis de verdade no chat."
                value={settings.emojis.transform}
                onValueChange={transform =>
                    api.jsonStorage.set({
                        expressions: {
                            emojis: { transform },
                        },
                    })
                }
            />
            {settings.emojis.size > 0 && (
                <TableRow
                    label="Tamanho dos emojis"
                    trailing={
                        <TableRow.TrailingText
                            text={`${settings.emojis.size}px`}
                        />
                    }
                    subLabel={
                        <Slider
                            maximumValue={emojiSizeLadder.length - 1}
                            minimumValue={0}
                            onValueChange={index => {
                                const size = emojiSizeLadder[Math.round(index)]
                                if (size !== undefined) {
                                    api.jsonStorage.set({
                                        expressions: {
                                            emojis: { size },
                                        },
                                    })
                                }
                            }}
                            startIcon={
                                <TableRow.TrailingText
                                    text={emojiSizeLadder[0].toString()}
                                />
                            }
                            endIcon={
                                <TableRow.TrailingText
                                    text={emojiSizeLadder.at(-1)!.toString()}
                                />
                            }
                            step={1}
                            value={
                                emojiSizeLadder.indexOf(
                                    settings.emojis
                                        .size as (typeof emojiSizeLadder)[number],
                                ) ?? 1
                            }
                        />
                    }
                />
            )}
        </TableRowGroup>
    )
}

function StickersSettings({ api }: FakeNitroSettingsComponentProps) {
    const settings = api.jsonStorage.use(x => x.expressions)!.expressions

    return (
        <TableRowGroup title="Figurinhas" hasIcons>
            <TableSwitchRow
                icon={<TableRowAssetIcon name="LinkIcon" />}
                label="Enviar figurinhas personalizadas"
                subLabel="Transforma figurinhas indisponíveis em links ao enviar mensagens."
                value={settings.stickers.size > 0}
                onValueChange={enabled =>
                    api.jsonStorage.set({
                        expressions: {
                            stickers: { size: enabled ? 160 : 0 },
                        },
                    })
                }
            />
            <TableSwitchRow
                icon={<TableRowAssetIcon name="StickerIcon" />}
                label="Transformar links de figurinhas"
                subLabel="Mostra links de figurinhas como figurinhas de verdade no chat."
                value={settings.stickers.transform}
                onValueChange={transform =>
                    api.jsonStorage.set({
                        expressions: {
                            stickers: { transform },
                        },
                    })
                }
            />
            {settings.stickers.size > 0 && (
                <TableRow
                    label="Tamanho das figurinhas"
                    trailing={
                        <TableRow.TrailingText
                            text={`${settings.stickers.size}px`}
                        />
                    }
                    subLabel={
                        <Slider
                            maximumValue={stickerSizeLadder.length - 1}
                            minimumValue={0}
                            onValueChange={index => {
                                const size =
                                    stickerSizeLadder[Math.round(index)]
                                if (size !== undefined) {
                                    api.jsonStorage.set({
                                        expressions: {
                                            stickers: { size },
                                        },
                                    })
                                }
                            }}
                            startIcon={
                                <TableRow.TrailingText
                                    text={stickerSizeLadder[0].toString()}
                                />
                            }
                            endIcon={
                                <TableRow.TrailingText
                                    text={stickerSizeLadder.at(-1)!.toString()}
                                />
                            }
                            step={1}
                            value={
                                stickerSizeLadder.indexOf(
                                    settings.stickers
                                        .size as (typeof stickerSizeLadder)[number],
                                ) ?? 3
                            }
                        />
                    }
                />
            )}
        </TableRowGroup>
    )
}

function ExpressionsSettings({ api }: FakeNitroSettingsComponentProps) {
    const settings = api.jsonStorage.use(x => x.expressions)!.expressions

    return (
        <Stack spacing={8}>
            <TableRowGroup title="Expressões">
                <TableSwitchRow
                    icon={<TableRowAssetIcon name="ForumWarningIcon" />}
                    label="Verificar permissão de inserir links"
                    subLabel="Verifica se você tem permissão para enviar links incorporados antes de transformar as expressões."
                    value={settings.checkPermission}
                    onValueChange={checkPermission =>
                        api.jsonStorage.set({
                            expressions: { checkPermission },
                        })
                    }
                />
            </TableRowGroup>
            <TableRadioGroup
                defaultValue={settings.hyperlink}
                onChange={v => {
                    api.jsonStorage.set({
                        expressions: { hyperlink: v },
                    })
                }}
            >
                <TableRadioRow
                    label="Sem hiperlink"
                    subLabel="Usa URLs normais."
                    value={false}
                />
                <TableRadioRow
                    label="Hiperlink com nome"
                    subLabel="Cria hiperlinks das expressões com os nomes delas."
                    value="name"
                />
                <TableRadioRow
                    label="Hiperlink invisível"
                    subLabel="Cria hiperlinks das expressões com caracteres invisíveis."
                    value="invisible"
                />
            </TableRadioGroup>
        </Stack>
    )
}

function StreamSettings({ api }: FakeNitroSettingsComponentProps) {
    const stream = api.jsonStorage.use(x => 'stream' in x)!.stream

    return (
        <TableRowGroup title="Transmissão">
            <TableSwitchRow
                icon={<TableRowAssetIcon name="ScreenStreamIcon" />}
                label="Transmissão em alta qualidade"
                subLabel="Transmite vídeo em qualidade mais alta nas chamadas de voz."
                value={stream}
                onValueChange={stream =>
                    api.jsonStorage.set({
                        stream,
                    })
                }
            />
        </TableRowGroup>
    )
}
