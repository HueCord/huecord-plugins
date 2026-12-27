import Page from '@huecord/components/Page'
import { Design } from '@huecord/discord/design'
import { ScrollView } from 'react-native'
import ButtonList, { useButtons } from './ButtonList'
import type { PluginSettingsComponent } from '@huecord/plugins/types'
import type { ComponentProps } from 'react'
import type { Settings } from './ButtonList'

const { Stack, Text } = Design

type Props = ComponentProps<PluginSettingsComponent<{ jsonStorage: Settings }>>

export default function SettingsComponent({ api: { jsonStorage } }: Props) {
    const buttons = useButtons()

    return (
        <ScrollView>
            <Page>
                <Stack spacing={16}>
                    <ButtonList storage={jsonStorage} />
                    <Text variant="text-sm/medium" color="text-muted">
                        {buttons.length
                            ? 'Só aparecem aqui os plugins ligados que têm botão na barra lateral. Ocultar o botão não desliga o plugin. Para abrir esta lista mais rápido, segure qualquer botão da barra.'
                            : 'Nenhum plugin ligado tem botão na barra lateral. Ligue, por exemplo, o AutoQuest, o MiniGerente ou o Rich Presence.'}
                    </Text>
                </Stack>
            </Page>
        </ScrollView>
    )
}
