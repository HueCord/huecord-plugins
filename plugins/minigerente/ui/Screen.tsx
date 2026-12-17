import Page from '@huecord/components/Page'
import TableRowAssetIcon from '@huecord/components/TableRowAssetIcon'
import { Design } from '@huecord/discord/design'
import { useSyncExternalStore } from 'react'
import { ScrollView } from 'react-native'
import { instance } from '../instance'
import { statusText } from '../text'
import ProgressBar from './ProgressBar'

const { Button, Card, Stack, TableRow, TableRowGroup, Text } = Design

const noop = () => () => {}

function CurrentTask() {
    const tasks = instance.tasks
    useSyncExternalStore(tasks?.subscribe ?? noop, () => tasks?.version() ?? 0)
    const task = tasks?.current() ?? null

    return (
        <Card>
            <Stack spacing={10}>
                <Text variant="heading-md/semibold">Tarefa atual</Text>
                <Text variant="text-sm/medium" color="text-muted">
                    {task
                        ? statusText(task).replaceAll('**', '')
                        : 'Nenhuma tarefa rodando. Use os comandos no chat de qualquer conversa.'}
                </Text>
                {task && task.job.total !== null && (
                    <ProgressBar value={task.job.done} max={task.job.total} />
                )}
                {task && (
                    <Button
                        text={task.job.stopped ? 'Parando...' : 'Parar'}
                        variant="destructive"
                        size="sm"
                        disabled={task.job.stopped}
                        onPress={() => tasks?.stop()}
                    />
                )}
            </Stack>
        </Card>
    )
}

export default function Screen() {
    if (!instance.tasks)
        return (
            <Page>
                <Text variant="text-md/medium">
                    Ative o plugin para usar o MiniGerente.
                </Text>
            </Page>
        )

    return (
        <ScrollView>
            <Page>
                <Stack spacing={24}>
                    <CurrentTask />
                    <TableRowGroup title="Comandos">
                        {instance.commands.map(command => (
                            <TableRow
                                key={command.name}
                                icon={<TableRowAssetIcon name="SlashBoxIcon" />}
                                label={`/${command.name}`}
                                subLabel={command.description}
                            />
                        ))}
                    </TableRowGroup>
                    <Text variant="text-sm/medium" color="text-muted">
                        Tudo é feito devagar de propósito, para não marcar a sua
                        conta. Antes de cada ação, o MiniGerente pergunta se
                        você tem certeza. Mensagens apagadas não voltam.
                    </Text>
                </Stack>
            </Page>
        </ScrollView>
    )
}
