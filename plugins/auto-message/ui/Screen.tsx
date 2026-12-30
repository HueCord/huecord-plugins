import Page from '@huecord/components/Page'
import TableRowAssetIcon from '@huecord/components/TableRowAssetIcon'
import { ToastActionCreators } from '@huecord/discord/actions'
import { Design } from '@huecord/discord/design'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { ScrollView } from 'react-native'
import { confirm } from '../confirm'
import {
    changeEntry,
    DefaultSettings,
    draftOf,
    draftProblem,
    emptyDraft,
    intervalText,
    isCommand,
    MaxEntries,
    MaxTextLength,
    MinIntervalMinutes,
    parseChannelId,
    saveDraft,
    statusOf,
    toggle,
} from '../entries'
import { instance, setDraft, subscribeDraft } from '../instance'
import type { PluginSettingsComponent } from '@huecord/plugins/types'
import type { ComponentProps } from 'react'
import type { Draft, Entry, Outcome, Settings } from '../entries'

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

const RefreshMs = 15_000

type Props = ComponentProps<PluginSettingsComponent<{ jsonStorage: Settings }>>

const toast = (text: string) =>
    ToastActionCreators.open('AUTO_MESSAGE', { text })

function outcomeText(outcome: Outcome | null) {
    switch (outcome?.kind) {
        case 'sent':
            return 'Enviado'
        case 'wait':
            return 'O canal está em modo lento. Vai ser enviado depois.'
        case 'failed':
        case 'refused':
            return `Não foi: ${outcome.reason}`
        default:
            return 'Sem conexão. Tente de novo em instantes.'
    }
}

function useNow() {
    const [now, setNow] = useState(Date.now)
    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), RefreshMs)
        return () => clearInterval(timer)
    }, [])
    return now
}

function ChannelField({
    draft,
    change,
}: {
    draft: Draft
    change(change: Partial<Draft>): void
}) {
    const [input, setInput] = useState('')
    const channelId = parseChannelId(input)
    const isUnknown =
        input.trim() !== '' && !(channelId && instance.placeOf?.(channelId))

    const pickOpenChannel = () => {
        const openId = instance.openChannelId?.()
        const place = openId ? instance.placeOf?.(openId) : null
        if (!place) return toast('Abra um canal primeiro e volte aqui.')
        setInput('')
        change({ place })
    }

    return (
        <Stack spacing={8}>
            <TableRowGroup>
                <TableRow
                    icon={<TableRowAssetIcon name="HashmarkIcon" />}
                    label={draft.place?.name ?? 'Nenhum canal escolhido'}
                    subLabel="Toque para usar o último canal que você abriu"
                    onPress={pickOpenChannel}
                />
            </TableRowGroup>
            <TextInput
                label="Ou cole o link ou o ID do canal"
                placeholder="https://discord.com/channels/..."
                value={input}
                onChange={(value: string) => {
                    setInput(value)
                    const id = parseChannelId(value)
                    const place = id ? instance.placeOf?.(id) : null
                    if (place) change({ place })
                }}
            />
            {isUnknown && (
                <Text variant="text-sm/medium" color="text-muted">
                    Não achei esse canal na sua conta.
                </Text>
            )}
        </Stack>
    )
}

function Editor({
    draft,
    onSave,
}: {
    draft: Draft
    onSave(draft: Draft): void
}) {
    const [form, setForm] = useState(draft)
    const change = (part: Partial<Draft>) =>
        setForm(old => ({ ...old, ...part }))
    const problem = draftProblem(form)

    return (
        <Card>
            <Stack spacing={16}>
                <Text variant="heading-md/semibold">
                    {form.id ? 'Editar envio' : 'Novo envio'}
                </Text>
                <ChannelField draft={form} change={change} />
                <TextInput
                    label="Mensagem ou comando"
                    placeholder="Oi, pessoal!  ou  /bump"
                    value={form.text}
                    maxLength={MaxTextLength}
                    onChange={(text: string) => change({ text })}
                />
                <Text variant="text-sm/medium" color="text-muted">
                    {isCommand(form.text)
                        ? 'Vai ser enviado como comando de barra. Se ele tiver opções, escreva nome:valor.'
                        : 'Para usar um comando de barra, comece com /.'}
                </Text>
                <TextInput
                    label="Repetir a cada (minutos)"
                    placeholder={`No mínimo ${MinIntervalMinutes}`}
                    value={form.interval}
                    onChange={(interval: string) => change({ interval })}
                />
                {problem && (
                    <Text variant="text-sm/medium" color="text-muted">
                        {problem}
                    </Text>
                )}
                <Button
                    text="Salvar"
                    disabled={problem !== null}
                    onPress={() => onSave(form)}
                />
                <Button
                    text="Cancelar"
                    variant="secondary"
                    onPress={() => setDraft(undefined)}
                />
            </Stack>
        </Card>
    )
}

function EntryRows({
    entry,
    now,
    update,
}: {
    entry: Entry
    now: number
    update(work: (entries: Entry[]) => Entry[]): void
}) {
    const userId = instance.userId?.()
    const isMine = entry.userId === userId

    const sendNow = async () =>
        toast(
            outcomeText((await instance.scheduler?.sendNow(entry.id)) ?? null),
        )

    const remove = async () => {
        if (
            await confirm(
                'Apagar este envio?',
                `Nada mais será enviado em ${entry.place}.`,
                'Apagar',
            )
        )
            update(entries => entries.filter(({ id }) => id !== entry.id))
    }

    return (
        <TableRowGroup title={entry.place}>
            <TableSwitchRow
                label={entry.text}
                subLabel={`A cada ${intervalText(entry.intervalMinutes)}. ${statusOf(entry, userId, now)}`}
                value={entry.enabled}
                disabled={!isMine}
                onValueChange={(enabled: boolean) =>
                    update(entries =>
                        changeEntry(
                            entries,
                            entry.id,
                            toggle(enabled, Date.now()),
                        ),
                    )
                }
            />
            {isMine && (
                <TableRow
                    icon={<TableRowAssetIcon name="SendMessageIcon" />}
                    label="Enviar agora"
                    onPress={() => void sendNow().catch(() => {})}
                />
            )}
            {isMine && (
                <TableRow
                    icon={<TableRowAssetIcon name="PencilIcon" />}
                    label="Editar"
                    onPress={() => setDraft(draftOf(entry))}
                />
            )}
            <TableRow
                icon={<TableRowAssetIcon name="TrashIcon" variant="danger" />}
                label="Apagar"
                variant="danger"
                onPress={() => void remove().catch(() => {})}
            />
        </TableRowGroup>
    )
}

export default function Screen({ api: { jsonStorage: storage } }: Props) {
    const { entries } = { ...DefaultSettings, ...storage.use() }
    const draft = useSyncExternalStore(subscribeDraft, () => instance.draft)
    const now = useNow()

    if (!instance.scheduler)
        return (
            <Page>
                <Text variant="text-md/medium">
                    Ative o plugin para usar a Mensagem automática.
                </Text>
            </Page>
        )

    const update = (work: (entries: Entry[]) => Entry[]) =>
        void storage.set(
            { entries: work(storage.cache?.entries ?? entries) },
            true,
        )

    const save = (form: Draft) => {
        const userId = instance.userId?.()
        if (!userId) return
        update(old => saveDraft(old, form, userId, Date.now()))
        setDraft(undefined)
    }

    return (
        <ScrollView keyboardShouldPersistTaps="handled">
            <Page>
                <Stack spacing={24}>
                    {draft ? (
                        <Editor
                            key={`${draft.id}:${draft.place?.channelId}`}
                            draft={draft}
                            onSave={save}
                        />
                    ) : (
                        <Button
                            text={
                                entries.length >= MaxEntries
                                    ? `Limite de ${MaxEntries} envios`
                                    : 'Novo envio'
                            }
                            disabled={entries.length >= MaxEntries}
                            onPress={() => setDraft(emptyDraft())}
                        />
                    )}
                    {entries.map(entry => (
                        <EntryRows
                            key={entry.id}
                            entry={entry}
                            now={now}
                            update={update}
                        />
                    ))}
                    <Text variant="text-sm/medium" color="text-muted">
                        Os envios só acontecem com o Discord aberto. Se o
                        horário passar com ele fechado, sai uma vez só quando
                        você voltar.
                    </Text>
                    <Text variant="text-sm/medium" color="text-muted">
                        Atenção: o Discord não permite automatizar contas de
                        usuário e pode punir quem abusa. Use intervalos longos e
                        só em servidores que aceitam isso.
                    </Text>
                </Stack>
            </Page>
        </ScrollView>
    )
}
