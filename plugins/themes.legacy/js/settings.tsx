import { getAssetIdByName } from '@huecord/assets'
import Page from '@huecord/components/Page'
import { ToastActionCreators } from '@huecord/discord/actions'
import { Design } from '@huecord/discord/design'
import { useState } from 'react'
import { ScrollView } from 'react-native'
import { importLegacyFontPack, importLegacyTheme, removeLegacyImport } from '.'
import type { PluginSettingsComponent } from '@huecord/plugins/types'
import type { ComponentProps } from 'react'
import type { Storage } from '.'

const { Button, IconButton, Stack, TableRow, TableRowGroup, TextInput } = Design

function showErrorToast(e: unknown) {
    ToastActionCreators.open('HUECORD_LEGACY_THEMES_ERROR', {
        text: e instanceof Error ? e.message : String(e),
        variant: 'critical',
    })
}

type Props = ComponentProps<PluginSettingsComponent<{ jsonStorage: Storage }>>

export default function LegacyThemesSettings({
    api: { jsonStorage: storage },
}: Props) {
    const data = storage.use()
    const themes = Object.entries(data?.themes ?? {})
    const fonts = Object.entries(data?.fonts ?? {})
    const [url, setUrl] = useState('')
    const [busy, setBusy] = useState(false)
    const TrashIcon = getAssetIdByName('TrashIcon')!

    const run = (task: (url: string) => Promise<void>) => {
        setBusy(true)
        task(url.trim())
            .then(() => setUrl(''), showErrorToast)
            .finally(() => setBusy(false))
    }

    return (
        <ScrollView>
            <Page>
                <TextInput
                    label="URL do tema ou do pacote de fontes"
                    onChange={setUrl}
                    placeholder="https://example.com/theme.json"
                    size="md"
                    value={url}
                />
                <Stack direction="horizontal" spacing={8}>
                    <Button
                        grow
                        disabled={busy || !url.trim()}
                        onPress={() => run(importLegacyTheme)}
                        text="Importar tema"
                        variant="primary"
                    />
                    <Button
                        grow
                        disabled={busy || !url.trim()}
                        onPress={() => run(importLegacyFontPack)}
                        text="Importar fontes"
                        variant="secondary"
                    />
                </Stack>
                <TableRowGroup title="Temas">
                    {!themes.length && (
                        <TableRow
                            label="Nenhum tema importado"
                            subLabel="Importe um tema legado pela URL acima."
                            disabled
                        />
                    )}
                    {themes.map(([source, theme]) => (
                        <TableRow
                            key={source}
                            label={theme.name}
                            subLabel={source}
                            trailing={
                                <IconButton
                                    icon={TrashIcon}
                                    onPress={() =>
                                        removeLegacyImport(
                                            'themes',
                                            source,
                                        ).catch(showErrorToast)
                                    }
                                    size="sm"
                                    variant="destructive"
                                />
                            }
                        />
                    ))}
                </TableRowGroup>
                <TableRowGroup title="Pacotes de fontes">
                    {!fonts.length && (
                        <TableRow
                            label="Nenhum pacote de fontes importado"
                            subLabel="Importe um pacote de fontes legado pela URL acima."
                            disabled
                        />
                    )}
                    {fonts.map(([source, { pack }]) => (
                        <TableRow
                            key={source}
                            label={pack.name}
                            subLabel={source}
                            trailing={
                                <IconButton
                                    icon={TrashIcon}
                                    onPress={() =>
                                        removeLegacyImport(
                                            'fonts',
                                            source,
                                        ).catch(showErrorToast)
                                    }
                                    size="sm"
                                    variant="destructive"
                                />
                            }
                        />
                    ))}
                </TableRowGroup>
            </Page>
        </ScrollView>
    )
}
