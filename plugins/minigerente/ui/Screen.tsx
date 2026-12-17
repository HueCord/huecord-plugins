import Page from '@huecord/components/Page'
import TableRowAssetIcon from '@huecord/components/TableRowAssetIcon'
import { Design } from '@huecord/discord/design'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { ScrollView } from 'react-native'
import { RelationActions } from '../actions'
import { instance, setTarget, subscribeTarget } from '../instance'
import { statusText } from '../text'
import ProgressBar from './ProgressBar'
import type { Actions, CleanForm, CleanTarget, Guild } from '../actions'

const {
    Button,
    Card,
    Stack,
    TableRow,
    TableRowGroup,
    TableSwitchRow,
    Text,
    TextInput,
} = Design

const noop = () => () => {}

const run = (work: () => Promise<unknown> | unknown) => {
    try {
        void Promise.resolve(work()).catch(() => {})
    } catch {}
}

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
                        ? statusText(task)
                        : 'Nenhuma tarefa rodando. Escolha uma ação abaixo.'}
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

function CleanMessages({
    actions,
    target,
}: {
    actions: Actions
    target: CleanTarget
}) {
    const [form, setForm] = useState<CleanForm>({})
    const set = (change: CleanForm) => setForm(old => ({ ...old, ...change }))
    const field = (
        key: keyof CleanForm,
        label: string,
        placeholder: string,
    ) => (
        <TextInput
            label={label}
            placeholder={placeholder}
            value={String(form[key] ?? '')}
            onChange={(value: string) => set({ [key]: value })}
        />
    )

    return (
        <Card>
            <Stack spacing={12}>
                <Text variant="heading-md/semibold">
                    Limpar minhas mensagens
                </Text>
                <Text variant="text-sm/medium" color="text-muted">
                    {target.name ? `Em #${target.name}. ` : 'Nesta conversa. '}
                    Deixe em branco o que não quiser filtrar.
                </Text>
                {field('amount', 'Quantidade', 'Todas')}
                {field('since', 'Desde', 'dd/mm/aaaa')}
                {field('until', 'Até', 'dd/mm/aaaa')}
                {field('containing', 'Contendo o texto', 'Qualquer texto')}
                {field(
                    'kinds',
                    'Tipo',
                    'anexo, imagem, vídeo, link, embed ou figurinha',
                )}
                <TableRowGroup>
                    <TableSwitchRow
                        label="Manter as fixadas"
                        value={!!form.keepPinned}
                        onValueChange={(keepPinned: boolean) =>
                            set({ keepPinned })
                        }
                    />
                    {target.guildId ? (
                        <TableSwitchRow
                            label="Servidor inteiro"
                            subLabel="Apaga em todos os canais deste servidor"
                            value={!!form.wholeGuild}
                            onValueChange={(wholeGuild: boolean) =>
                                set({ wholeGuild })
                            }
                        />
                    ) : null}
                </TableRowGroup>
                <Button
                    text="Apagar"
                    variant="destructive"
                    onPress={() =>
                        run(async () => {
                            await actions.cleanMessages(target, form)
                            if (instance.tasks?.current()) setTarget(undefined)
                        })
                    }
                />
                <Button
                    text="Fechar"
                    variant="secondary"
                    onPress={() => setTarget(undefined)}
                />
            </Stack>
        </Card>
    )
}

function GuildPicker({
    actions,
    onClose,
}: {
    actions: Actions
    onClose(): void
}) {
    const [guilds, setGuilds] = useState<Guild[] | null | undefined>()
    const [keep, setKeep] = useState<Set<string>>(new Set())

    useEffect(() => {
        let alive = true
        actions
            .fetchGuilds()
            .then(list => alive && setGuilds(list))
            .catch(() => alive && setGuilds(null))
        return () => {
            alive = false
        }
    }, [actions])

    const leavable = guilds?.filter(g => !g.owner) ?? []
    const leaving = leavable.filter(g => !keep.has(g.id)).length

    return (
        <Stack spacing={16}>
            <Text variant="text-sm/medium" color="text-muted">
                {guilds === undefined
                    ? 'Carregando seus servidores...'
                    : guilds === null
                      ? 'Não consegui carregar seus servidores.'
                      : 'Desligue os servidores que você quer manter. Os seus servidores nunca saem da lista.'}
            </Text>
            {leavable.length > 0 && (
                <TableRowGroup title="Sair destes servidores">
                    {leavable.map(guild => (
                        <TableSwitchRow
                            key={guild.id}
                            label={guild.name}
                            value={!keep.has(guild.id)}
                            onValueChange={(leave: boolean) =>
                                setKeep(old => {
                                    const next = new Set(old)
                                    if (leave) next.delete(guild.id)
                                    else next.add(guild.id)
                                    return next
                                })
                            }
                        />
                    ))}
                </TableRowGroup>
            )}
            <Button
                text={
                    leaving
                        ? `Sair de ${leaving} ${leaving === 1 ? 'servidor' : 'servidores'}`
                        : 'Nenhum servidor escolhido'
                }
                variant="destructive"
                disabled={!leaving}
                onPress={() =>
                    run(async () => {
                        await actions.leaveGuilds(keep)
                        if (instance.tasks?.current()) onClose()
                    })
                }
            />
            <Button text="Voltar" variant="secondary" onPress={onClose} />
        </Stack>
    )
}

function ActionList({
    actions,
    onPickGuilds,
}: {
    actions: Actions
    onPickGuilds(): void
}) {
    return (
        <>
            <TableRowGroup title="Conversas">
                <TableRow
                    icon={<TableRowAssetIcon name="ChatXIcon" />}
                    label="Fechar todas as DMs"
                    subLabel="Tira as DMs da lista. As mensagens continuam lá."
                    arrow
                    onPress={() => run(() => actions.closeDms(false))}
                />
                <TableRow
                    icon={<TableRowAssetIcon name="GroupIcon" />}
                    label="Fechar DMs e sair dos grupos"
                    subLabel="Sai dos grupos sem avisar ninguém"
                    arrow
                    onPress={() => run(() => actions.closeDms(true))}
                />
                <TableRow
                    icon={<TableRowAssetIcon name="TrashIcon" />}
                    label="Limpar mensagens de uma conversa"
                    subLabel="Segure uma conversa ou canal e toque em Limpar minhas mensagens"
                />
            </TableRowGroup>
            <TableRowGroup title="Servidores">
                <TableRow
                    icon={<TableRowAssetIcon name="DoorExitIcon" />}
                    label="Sair de servidores"
                    subLabel="Escolha quais manter antes de sair"
                    arrow
                    onPress={onPickGuilds}
                />
            </TableRowGroup>
            <TableRowGroup title="Amigos">
                {(
                    [
                        ['friends', 'UserMinusIcon'],
                        ['incoming', 'CircleXIcon'],
                        ['outgoing', 'UserPlusIcon'],
                        ['blocked', 'LockUnlockedIcon'],
                    ] as const
                ).map(([kind, icon]) => (
                    <TableRow
                        key={kind}
                        icon={<TableRowAssetIcon name={icon} />}
                        label={RelationActions[kind].label}
                        subLabel={RelationActions[kind].description}
                        arrow
                        onPress={() => run(() => actions.relations(kind))}
                    />
                ))}
            </TableRowGroup>
        </>
    )
}

export default function Screen() {
    const target = useSyncExternalStore(subscribeTarget, () => instance.target)
    const [pickingGuilds, setPickingGuilds] = useState(false)
    const actions = instance.actions

    if (!actions)
        return (
            <Page>
                <Text variant="text-md/medium">
                    Ative o plugin para usar o MiniGerente.
                </Text>
            </Page>
        )

    return (
        <ScrollView keyboardShouldPersistTaps="handled">
            <Page>
                <Stack spacing={24}>
                    <CurrentTask />
                    {target && (
                        <CleanMessages
                            key={target.channelId}
                            actions={actions}
                            target={target}
                        />
                    )}
                    {pickingGuilds ? (
                        <GuildPicker
                            actions={actions}
                            onClose={() => setPickingGuilds(false)}
                        />
                    ) : (
                        <ActionList
                            actions={actions}
                            onPickGuilds={() => setPickingGuilds(true)}
                        />
                    )}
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
