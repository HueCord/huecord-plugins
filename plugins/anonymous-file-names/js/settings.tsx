import { getAssetIdByName } from '@huecord/assets'
import Page from '@huecord/components/Page'
import { Design } from '@huecord/discord/design'
import { useState } from 'react'
import { ScrollView } from 'react-native'
import { DEFAULT_CHARSET, DEFAULT_LEN } from '.'
import { MAX_LEN } from './name'
import type { PluginSettingsComponent } from '@huecord/plugins/types'
import type { ComponentProps } from 'react'
import type { Settings } from '.'

const { Button, Stack, TextInput } = Design

type Props = ComponentProps<PluginSettingsComponent<{ jsonStorage: Settings }>>

export default function SettingsComponent({
    api: { jsonStorage: storage },
}: Props) {
    const { length, charset } = storage.use()!
    const [lengthError, setLengthError] = useState('')
    const [charsetError, setCharsetError] = useState('')

    return (
        <ScrollView keyboardShouldPersistTaps="handled">
            <Page>
                <TextInput
                    label="Tamanho do nome do arquivo"
                    placeholder={String(DEFAULT_LEN)}
                    defaultValue={String(length ?? DEFAULT_LEN)}
                    status={lengthError ? 'error' : 'default'}
                    errorMessage={lengthError || undefined}
                    onChange={value => {
                        const n = Number(value)

                        if (!Number.isInteger(n) || n < 1 || n > MAX_LEN) {
                            setLengthError(
                                `O tamanho deve ser um número inteiro entre 1 e ${MAX_LEN}`,
                            )
                            return
                        }

                        setLengthError('')
                        storage.set({ length: n })
                    }}
                />
                <Stack>
                    <TextInput
                        label="Conjunto de caracteres"
                        placeholder={DEFAULT_CHARSET}
                        defaultValue={charset ?? ''}
                        status={charsetError ? 'error' : 'default'}
                        errorMessage={charsetError || undefined}
                        onChange={value => {
                            if (value.length === 0) {
                                setCharsetError(
                                    'O conjunto de caracteres não pode ficar vazio',
                                )
                                return
                            }

                            setCharsetError('')
                            storage.set({ charset: value })
                        }}
                    />
                    <Button
                        variant="secondary"
                        size="sm"
                        icon={getAssetIdByName('RetryIcon')}
                        text="Restaurar conjunto de caracteres padrão"
                        onPress={() =>
                            storage.set({ charset: DEFAULT_CHARSET })
                        }
                    />
                </Stack>
            </Page>
        </ScrollView>
    )
}
