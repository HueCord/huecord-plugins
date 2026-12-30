import Page from '@huecord/components/Page'
import TableRowAssetIcon from '@huecord/components/TableRowAssetIcon'
import { Design } from '@huecord/discord/design'
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { ScrollView } from 'react-native'
import { confirm } from '../confirm'
import { MaxVisible, searchGuilds, targetsOf } from '../guilds'
import { instance } from '../instance'
import { DefaultOptions } from '../runner'
import { failureText, progressText, resultLines } from '../text'
import ProgressBar from './ProgressBar'
import type { Guild } from '../guilds'
import type { Options } from '../runner'
import type { Session, State } from '../session'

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

const OptionRows: [
    key: keyof Options,
    icon: string,
    label: string,
    subLabel: string,
][] = [
    [
        'identity',
        'ServerIcon',
        'Nome e ícone',
        'Usa o nome e a imagem da origem',
    ],
    [
        'roles',
        'ShieldIcon',
        'Cargos',
        'Cores, ordem e permissões. Os cargos de bots ficam de fora.',
    ],
    [
        'channels',
        'HashmarkIcon',
        'Canais e categorias',
        'Texto, voz e fórum, com tópicos e permissões por cargo',
    ],
    [
        'emojis',
        'ReactionIcon',
        'Emojis',
        'Até 50 comuns e 50 animados. É a parte mais demorada.',
    ],
    ['sounds', 'SoundboardIcon', 'Sons', 'Até 8 sons da mesa de som'],
]

function useGuilds() {
    const [guilds, setGuilds] = useState<Guild[] | null | undefined>()
    const [round, setRound] = useState(0)

    useEffect(() => {
        let alive = true
        setGuilds(undefined)
        Promise.resolve(instance.fetchGuilds?.() ?? null)
            .then(list => alive && setGuilds(list))
            .catch(() => alive && setGuilds(null))
        return () => {
            alive = false
        }
    }, [round])

    return [guilds, useCallback(() => setRound(n => n + 1), [])] as const
}

function Status({ session, state }: { session: Session; state: State }) {
    if (state.status === 'idle') return null

    if (state.status === 'running')
        return (
            <Card>
                <Stack spacing={12}>
                    <Text variant="heading-md/semibold">Montando</Text>
                    <Text variant="text-sm/medium" color="text-muted">
                        {progressText(state.progress)}
                    </Text>
                    {state.progress.total > 1 && (
                        <ProgressBar
                            value={state.progress.done}
                            max={state.progress.total}
                        />
                    )}
                    <Text variant="text-sm/medium" color="text-muted">
                        Deixe o app aberto até o fim.
                    </Text>
                    <Button
                        size="sm"
                        variant="destructive"
                        text={state.stopping ? 'Parando...' : 'Parar'}
                        disabled={state.stopping}
                        onPress={() => session.stop()}
                    />
                </Stack>
            </Card>
        )

    return (
        <Card>
            <Stack spacing={12}>
                <Text variant="heading-md/semibold">
                    {state.status === 'done'
                        ? `Pronto: ${state.result.name}`
                        : 'Não terminou'}
                </Text>
                {(state.status === 'done'
                    ? resultLines(state.result)
                    : [failureText(state.reason)]
                ).map(line => (
                    <Text
                        key={line}
                        variant="text-sm/medium"
                        color="text-muted"
                    >
                        {line}
                    </Text>
                ))}
                <Button
                    size="sm"
                    variant="secondary"
                    text="Fechar"
                    onPress={() => session.dismiss()}
                />
            </Stack>
        </Card>
    )
}

function SourcePicker({
    guilds,
    value,
    exceptId,
    onChange,
}: {
    guilds: Guild[]
    value: string | undefined
    exceptId: string | undefined
    onChange(id: string): void
}) {
    const [query, setQuery] = useState('')
    const found = searchGuilds(guilds, query, exceptId)
    const visible = found.slice(0, MaxVisible)

    return (
        <Stack spacing={12}>
            <TextInput
                label="Procurar"
                placeholder="Nome do servidor"
                value={query}
                onChange={setQuery}
            />
            {visible.length > 0 && (
                <TableRadioGroup
                    title="2. Servidor que serve de inspiração"
                    value={value ?? ''}
                    onChange={onChange}
                >
                    {visible.map(({ id, name }) => (
                        <TableRadioRow key={id} label={name} value={id} />
                    ))}
                </TableRadioGroup>
            )}
            {found.length !== visible.length && (
                <Text variant="text-sm/medium" color="text-muted">
                    {`Mais ${found.length - visible.length}. Digite o nome para achar.`}
                </Text>
            )}
            {!found.length && (
                <Text variant="text-sm/medium" color="text-muted">
                    Nenhum servidor com esse nome.
                </Text>
            )}
        </Stack>
    )
}

function Setup({ session }: { session: Session }) {
    const [guilds, reload] = useGuilds()
    const [targetId, setTargetId] = useState<string>()
    const [sourceId, setSourceId] = useState<string>()
    const [options, setOptions] = useState<Options>(DefaultOptions)

    if (!guilds)
        return (
            <Stack spacing={12}>
                <Text variant="text-md/medium" color="text-muted">
                    {guilds === undefined
                        ? 'Carregando os seus servidores...'
                        : 'Não consegui carregar os seus servidores.'}
                </Text>
                {guilds === null && (
                    <Button text="Tentar de novo" onPress={reload} />
                )}
            </Stack>
        )

    const targets = targetsOf(guilds, Date.now())
    const target = targets.find(({ id }) => id === targetId)
    const source = guilds.find(({ id }) => id === sourceId && id !== target?.id)

    const start = async () => {
        const userId = instance.userId?.()
        if (!target || !source || !userId) return
        const accepted = await confirm(
            `Montar "${target.name}"?`,
            `Os canais e cargos que já existem em "${target.name}" serão trocados pelos de "${source.name}", conforme o que você marcou. Isso não pode ser desfeito.`,
            'Montar',
        )
        if (accepted)
            await session.start({
                sourceId: source.id,
                targetId: target.id,
                userId,
                options,
            })
    }

    return (
        <Stack spacing={24}>
            {targets.length ? (
                <TableRadioGroup
                    title="1. O seu servidor novo"
                    value={target?.id ?? ''}
                    onChange={setTargetId}
                >
                    {targets.map(({ id, name }) => (
                        <TableRadioRow key={id} label={name} value={id} />
                    ))}
                </TableRadioGroup>
            ) : (
                <Card>
                    <Stack spacing={8}>
                        <Text variant="heading-md/semibold">
                            Crie um servidor primeiro
                        </Text>
                        <Text variant="text-sm/medium" color="text-muted">
                            Toque no + da lista de servidores, crie um servidor
                            vazio e volte aqui. Só aparecem servidores seus com
                            menos de 24 horas, para nunca apagar um servidor em
                            uso.
                        </Text>
                    </Stack>
                </Card>
            )}
            <Button
                size="sm"
                variant="secondary"
                text="Atualizar a lista"
                onPress={reload}
            />
            <SourcePicker
                guilds={guilds}
                value={source?.id}
                exceptId={target?.id}
                onChange={setSourceId}
            />
            <TableRowGroup title="3. O que copiar">
                {OptionRows.map(([key, icon, label, subLabel]) => (
                    <TableSwitchRow
                        key={key}
                        icon={<TableRowAssetIcon name={icon} />}
                        label={label}
                        subLabel={subLabel}
                        value={options[key]}
                        onValueChange={(value: boolean) =>
                            setOptions(old => ({ ...old, [key]: value }))
                        }
                    />
                ))}
            </TableRowGroup>
            <Button
                text="Montar o servidor"
                disabled={!target || !source}
                onPress={() => void start().catch(() => {})}
            />
            <Text variant="text-sm/medium" color="text-muted">
                Mensagens, membros, bots e figurinhas não são copiados. Se o
                servidor novo não aceitar um fórum, ele vira canal de texto. O
                trabalho é feito devagar de propósito, para não marcar a sua
                conta: um servidor grande pode levar vários minutos.
            </Text>
        </Stack>
    )
}

function Content({ session }: { session: Session }) {
    const state = useSyncExternalStore(session.subscribe, session.get)

    return (
        <Stack spacing={24}>
            <Status session={session} state={state} />
            {state.status !== 'running' && <Setup session={session} />}
        </Stack>
    )
}

export default function Screen() {
    const { session } = instance

    return (
        <ScrollView keyboardShouldPersistTaps="handled">
            <Page>
                {session ? (
                    <Content session={session} />
                ) : (
                    <Text variant="text-md/medium">
                        Ative o plugin para usar o Servidor Inspirado.
                    </Text>
                )}
            </Page>
        </ScrollView>
    )
}
