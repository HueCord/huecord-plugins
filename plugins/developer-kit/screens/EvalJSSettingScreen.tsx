import { Page } from '@huecord/components'
import { Design } from '@huecord/discord/design'
import { nodeUtil } from '@huecord/externals/browserify'
import { getErrorStack } from '@huecord/utils/error'
import { sleep } from '@huecord/utils/promise'
import { useRef, useState } from 'react'
import { ScrollView } from 'react-native'
import { api } from '..'

const {
    Button,
    Card,
    Slider,
    Stack,
    TableRow,
    TableRowGroup,
    TableSwitchRow,
    Text,
    TextArea,
} = Design

export default function EvalJSSettingScreen() {
    const code = useRef('')
    const [result, setResult] = useState('')
    const [awaitResult, setAwaitResult] = useState(true)
    const [showHidden, setShowHidden] = useState(true)
    const [inspectDepth, setInspectDepth] = useState(3)
    const [wordWrap, setWordWrap] = useState(true)

    return (
        <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
            <Page spacing={16}>
                <TextArea
                    autoFocus
                    label="Código"
                    onChange={v => {
                        code.current = v
                    }}
                    placeholder="huecord.discord.native.BundleUpdaterManager.reload()"
                    size="md"
                />
                <TableRowGroup title="Opções de inspeção">
                    <TableSwitchRow
                        label="Aguardar resultado"
                        onValueChange={setAwaitResult}
                        subLabel="Aguarda o resultado do código antes de exibi-lo."
                        value={awaitResult}
                    />
                    <TableSwitchRow
                        label="Mostrar propriedades ocultas"
                        onValueChange={setShowHidden}
                        subLabel="Mostra as propriedades ocultas do objeto."
                        value={showHidden}
                    />
                    <TableRow
                        label="Profundidade da inspeção"
                        subLabel="Até que nível do objeto a inspeção vai."
                        trailing={
                            <Text variant="text-sm/normal">{inspectDepth}</Text>
                        }
                    />
                </TableRowGroup>
                <Slider
                    endIcon={<Text variant="text-sm/normal">10</Text>}
                    maximumValue={10}
                    minimumValue={0}
                    onValueChange={setInspectDepth}
                    startIcon={<Text variant="text-sm/normal">0</Text>}
                    step={1}
                    value={inspectDepth}
                />
                <TableRowGroup title="Opções de exibição">
                    <TableSwitchRow
                        label="Quebra de linha"
                        subLabel="Resultados longos continuam na linha seguinte."
                        onValueChange={setWordWrap}
                        value={wordWrap}
                    />
                </TableRowGroup>
                <Stack>
                    <Text variant="heading-sm/semibold" color="text-strong">
                        Resultado
                    </Text>
                    <Card>
                        <ScrollView
                            nestedScrollEnabled
                            style={{ maxHeight: 300 }}
                        >
                            <ScrollView
                                nestedScrollEnabled
                                horizontal={!wordWrap}
                            >
                                <Text
                                    selectable
                                    style={{ fontFamily: 'monospace' }}
                                >
                                    {result || '<vazio>'}
                                </Text>
                            </ScrollView>
                        </ScrollView>
                    </Card>
                </Stack>
                <Button
                    onPress={async function onPress() {
                        const key = `_${Math.random().toString(36).substring(2, 15)}`

                        try {
                            if (!api) {
                                setResult(
                                    '<API do HueCord indisponível, o trecho será executado sem ela...>',
                                )

                                await sleep(1000)
                            }
                            // @ts-expect-error
                            else globalThis[key] = api

                            // biome-ignore lint/security/noGlobalEval: Intentional
                            const res = (0, eval)(
                                `var api=${key},{unscoped:huecord}=api;undefined;${code.current}//# sourceURL=HueCord:EvalJS`,
                            )

                            setResult(
                                nodeUtil.inspect(
                                    awaitResult ? await res : res,
                                    {
                                        depth: inspectDepth,
                                        showHidden,
                                    },
                                ),
                            )

                            // @ts-expect-error
                            delete globalThis[key]
                        } catch (e) {
                            setResult(getErrorStack(e))
                        }
                    }}
                    text="Executar"
                    variant="primary"
                />
            </Page>
        </ScrollView>
    )
}
