import Page from '@huecord/components/Page'
import TableRowAssetIcon from '@huecord/components/TableRowAssetIcon'
import { AlertActionCreators } from '@huecord/discord/actions'
import { Design } from '@huecord/discord/design'
import { useState } from 'react'
import { ScrollView } from 'react-native'
import { clearAllLogs, logCount } from './logger'
import { DefaultSettings } from './shared'
import type { PluginSettingsComponent } from '@huecord/plugins/types'
import type { ComponentProps } from 'react'
import type { Settings } from './shared'

const {
    AlertActionButton,
    AlertModal,
    Button,
    Stack,
    TableRowGroup,
    TableSwitchRow,
    Text,
} = Design

type Props = ComponentProps<PluginSettingsComponent<{ jsonStorage: Settings }>>

function confirmClear(onConfirm: () => void) {
    AlertActionCreators.openAlert(
        'palmdevs.message-logger.clear',
        <AlertModal
            title="Apagar todo o histórico?"
            content="As mensagens apagadas somem do chat e os textos antigos das editadas não voltam mais."
            actions={
                <>
                    <AlertActionButton
                        variant="destructive"
                        text="Apagar histórico"
                        onPress={onConfirm}
                    />
                    <AlertActionButton variant="secondary" text="Cancelar" />
                </>
            }
        />,
    )
}

const countText = (count: number) =>
    count === 0
        ? 'Nenhuma mensagem guardada.'
        : count === 1
          ? '1 mensagem guardada.'
          : `${count.toLocaleString('pt-BR')} mensagens guardadas.`

export default function SettingsComponent({
    api: { jsonStorage: storage },
}: Props) {
    const setting = <K extends keyof Settings>(key: K): Settings[K] =>
        storage.use(x => key in x)?.[key] ?? DefaultSettings[key]

    const logDeletes = setting('logDeletes')
    const logEdits = setting('logEdits')
    const ignoreSelf = setting('ignoreSelf')
    const ignoreBots = setting('ignoreBots')
    const keepHistory = setting('keepHistory')
    const [count, setCount] = useState(logCount)

    return (
        <Page>
            <ScrollView>
                <Stack spacing={24}>
                    <TableRowGroup title="Registrar">
                        <TableSwitchRow
                            icon={<TableRowAssetIcon name="TrashIcon" />}
                            label="Mensagens excluídas"
                            subLabel="Mantém no chat, com a etiqueta vermelha Apagada, as mensagens e os anexos excluídos."
                            value={logDeletes}
                            onValueChange={logDeletes =>
                                storage.set({ logDeletes })
                            }
                        />
                        <TableSwitchRow
                            icon={<TableRowAssetIcon name="PencilIcon" />}
                            label="Edições"
                            subLabel="Mostra o texto antigo em cima do novo, com a etiqueta azul Editada."
                            value={logEdits}
                            onValueChange={logEdits =>
                                storage.set({ logEdits })
                            }
                        />
                    </TableRowGroup>
                    <TableRowGroup title="Ignorar">
                        <TableSwitchRow
                            icon={<TableRowAssetIcon name="UserIcon" />}
                            label="Suas mensagens"
                            value={ignoreSelf}
                            onValueChange={ignoreSelf =>
                                storage.set({ ignoreSelf })
                            }
                        />
                        <TableSwitchRow
                            icon={<TableRowAssetIcon name="RobotIcon" />}
                            label="Bots"
                            value={ignoreBots}
                            onValueChange={ignoreBots =>
                                storage.set({ ignoreBots })
                            }
                        />
                    </TableRowGroup>
                    <TableRowGroup title="Histórico">
                        <TableSwitchRow
                            icon={<TableRowAssetIcon name="ClockIcon" />}
                            label="Guardar ao fechar o Discord"
                            subLabel="Fica só neste aparelho: até 1.000 mensagens, por 30 dias."
                            value={keepHistory}
                            onValueChange={keepHistory =>
                                storage.set({ keepHistory })
                            }
                        />
                    </TableRowGroup>
                    <Text variant="text-sm/medium" color="text-muted">
                        {countText(count)} Imagens e arquivos apagados podem
                        parar de abrir depois de algumas horas, porque o Discord
                        os remove do servidor.
                    </Text>
                    <Button
                        text="Apagar histórico"
                        variant="destructive"
                        disabled={count === 0}
                        onPress={() =>
                            confirmClear(() => {
                                clearAllLogs()
                                setCount(logCount())
                            })
                        }
                    />
                </Stack>
            </ScrollView>
        </Page>
    )
}
