import Page from '@huecord/components/Page'
import { Design } from '@huecord/discord/design'
import { useEffect, useLayoutEffect, useState } from 'react'
import { ScrollView, StyleSheet, TurboModuleRegistry } from 'react-native'
import { useStore } from 'zustand/react'
import { themesInternal } from '..'
import { showErrorToast } from '../utils/toasts'
import type { BackgroundSettings } from '@huecord/themes-api/types'
import type { TurboModule } from 'react-native'

const {
    Button,
    Slider,
    Stack,
    TableRadioGroup,
    TableRadioRow,
    TableRow,
    TableRowGroup,
    Text,
} = Design

const {
    store: {
        themesStore,
        themeBackgroundOf,
        setBackgroundSettings,
        importBackgroundImage,
    },
} = themesInternal

const styles = StyleSheet.create({
    content: {
        paddingBottom: 16,
    },
})

const MaxBlur = 25

interface ImageCropPicker extends TurboModule {
    openPicker(options: object): Promise<{ path: string }>
}

interface Props {
    navigation: {
        setOptions(options: object): void
    }
}

export default function HueCordThemesBackgroundSettingScreen({
    navigation,
}: Props) {
    const theme = useStore(themesStore, themeBackgroundOf)
    const settings = useStore(themesStore, s => s.selected.background)
    const source = settings?.source ?? 'theme'
    const base = source === 'theme' ? theme : undefined

    useLayoutEffect(() => {
        navigation.setOptions({ title: 'Plano de fundo' })
    }, [navigation])

    const update = (patch: Partial<BackgroundSettings>) =>
        setBackgroundSettings({ source, ...settings, ...patch }).catch(
            showErrorToast,
        )

    const pickImage = async () => {
        const picker =
            TurboModuleRegistry.get<ImageCropPicker>('RNCImageCropPicker')
        if (!picker) throw new Error('O seletor de imagens não está disponível')

        let picked: { path: string }
        try {
            picked = await picker.openPicker({
                mediaType: 'photo',
                multiple: false,
                cropping: false,
                compressImageQuality: 1,
                forceJpg: false,
            })
        } catch (e) {
            if ((e as { code?: string }).code === 'E_PICKER_CANCELLED') return
            throw e
        }

        const path = await importBackgroundImage(picked.path)
        await setBackgroundSettings({ ...settings, source: 'custom', path })
    }

    const onPickImage = () => {
        pickImage().catch(showErrorToast)
    }

    return (
        <ScrollView contentContainerStyle={styles.content}>
            <Page spacing={24}>
                <TableRadioGroup<BackgroundSettings['source']>
                    title="Imagem"
                    value={source}
                    onChange={next => {
                        if (next === 'custom' && !settings?.path) onPickImage()
                        else update({ source: next })
                    }}
                >
                    <TableRadioRow
                        value="theme"
                        label="Do tema"
                        subLabel={
                            theme
                                ? 'Usa o plano de fundo do seu tema de cores'
                                : 'Seu tema de cores não tem plano de fundo'
                        }
                    />
                    <TableRadioRow
                        value="custom"
                        label="Imagem personalizada"
                        subLabel="Usa uma imagem personalizada como plano de fundo"
                    />
                    <TableRadioRow value="none" label="Nenhum" />
                </TableRadioGroup>
                {source === 'custom' && (
                    <TableRowGroup>
                        <TableRow
                            label="Escolher imagem"
                            subLabel={
                                settings?.path?.split('/').pop() ??
                                'Nenhuma imagem escolhida'
                            }
                            arrow
                            onPress={onPickImage}
                        />
                    </TableRowGroup>
                )}
                {source !== 'none' && (
                    <TableRowGroup title="Aparência">
                        <SliderRow
                            label="Opacidade"
                            value={settings?.opacity ?? base?.opacity ?? 1}
                            min={0}
                            max={1}
                            step={0.05}
                            format={value => `${Math.round(value * 100)}%`}
                            onCommit={opacity => update({ opacity })}
                        />
                        <SliderRow
                            label="Desfoque"
                            value={settings?.blur ?? base?.blur ?? 0}
                            min={0}
                            max={MaxBlur}
                            step={1}
                            format={value => `${Math.round(value)}`}
                            onCommit={blur => update({ blur })}
                        />
                        <SliderRow
                            label="Escurecimento"
                            value={settings?.dimming ?? base?.dimming ?? 0.7}
                            min={0}
                            max={1}
                            step={0.05}
                            format={value => `${Math.round(value * 100)}%`}
                            onCommit={dimming => update({ dimming })}
                        />
                    </TableRowGroup>
                )}
                {settings && (
                    <Stack spacing={8}>
                        <Button
                            variant="secondary"
                            text="Redefinir"
                            onPress={() =>
                                setBackgroundSettings(null).catch(
                                    showErrorToast,
                                )
                            }
                        />
                        <Text variant="text-sm/medium" color="text-muted">
                            Volta a usar o plano de fundo do seu tema de cores.
                        </Text>
                    </Stack>
                )}
            </Page>
        </ScrollView>
    )
}

function SliderRow({
    label,
    value,
    min,
    max,
    step,
    format,
    onCommit,
}: {
    label: string
    value: number
    min: number
    max: number
    step: number
    format(value: number): string
    onCommit(value: number): void
}) {
    const [current, setCurrent] = useState(value)
    useEffect(() => setCurrent(value), [value])

    return (
        <TableRow
            label={label}
            trailing={
                <Text variant="text-sm/medium" color="text-muted">
                    {format(current)}
                </Text>
            }
            subLabel={
                <Slider
                    value={current}
                    minimumValue={min}
                    maximumValue={max}
                    step={step}
                    onValueChange={setCurrent}
                    onSlidingComplete={onCommit}
                />
            }
        />
    )
}
