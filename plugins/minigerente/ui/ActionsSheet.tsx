import { getAssetIdByName } from '@huecord/assets'
import { ActionSheetActionCreators } from '@huecord/discord/actions'
import { Design } from '@huecord/discord/design'
import { Stores } from '@huecord/discord/flux'
import { useState } from 'react'
import { instance, setTarget } from '../instance'
import {
    AmountOptions,
    formFor,
    guildPlace,
    periodOptions,
    placeText,
    QuickOptions,
} from '../menu'
import { statusText } from '../text'
import type { CleanOption, Place } from '../menu'

const { ActionSheet, ActionSheetRow, BottomSheetTitleHeader, Stack } = Design

const SheetKey = 'HueCordMiniGerente'

type GuildStore = { getGuild(id: string): { name?: string } | undefined }
type Page = 'main' | 'amount' | 'period'

const guildName = (guildId: string) =>
    (Stores.GuildStore as unknown as GuildStore | undefined)?.getGuild(guildId)
        ?.name

function Row({
    icon,
    label,
    subLabel,
    danger = false,
    arrow = false,
    onPress,
}: {
    icon: string
    label: string
    subLabel?: string
    danger?: boolean
    arrow?: boolean
    onPress(): void
}) {
    return (
        <ActionSheetRow
            label={label}
            subLabel={subLabel}
            variant={danger ? 'danger' : 'default'}
            arrow={arrow}
            icon={<ActionSheetRow.Icon source={getAssetIdByName(icon)!} />}
            onPress={onPress}
        />
    )
}

function closing(work: () => unknown) {
    return () => {
        ActionSheetActionCreators.hideActionSheet()
        void Promise.resolve(work()).catch(() => {})
    }
}

function RunningTask() {
    const tasks = instance.tasks
    const task = tasks?.current()
    if (!task) return null

    return (
        <ActionSheetRow.Group title="Tarefa atual" hasIcons>
            <Row
                icon="EyeIcon"
                label="Mostrar o progresso"
                subLabel={statusText(task)}
                onPress={closing(() => instance.widget?.show())}
            />
            <Row
                icon="StopIcon"
                label="Parar"
                danger
                onPress={closing(() => tasks?.stop())}
            />
        </ActionSheetRow.Group>
    )
}

function ActionsSheet({ place: initial }: { place: Place }) {
    const [place, setPlace] = useState(initial)
    const [page, setPage] = useState<Page>('main')
    const { kind, channelId, guildId } = place

    const clean = (option: CleanOption) =>
        closing(() =>
            instance.actions?.cleanMessages(place, formFor(place, option)),
        )

    const options = (list: CleanOption[]) =>
        list.map(option => (
            <Row
                key={option.id}
                icon={option.icon}
                label={option.label}
                danger={option.id === 'all'}
                onPress={clean(option)}
            />
        ))

    return (
        <ActionSheet scrollable startExpanded>
            <BottomSheetTitleHeader
                title="MiniGerente"
                subtitle={placeText(place)}
            />
            <Stack spacing={16}>
                {page === 'main' ? (
                    <>
                        <RunningTask />
                        <ActionSheetRow.Group
                            title="Limpar minhas mensagens"
                            hasIcons
                        >
                            {options(QuickOptions)}
                            <Row
                                icon="ListBulletsIcon"
                                label="Apagar as últimas mensagens"
                                arrow
                                onPress={() => setPage('amount')}
                            />
                            <Row
                                icon="ClockIcon"
                                label="Apagar por período"
                                arrow
                                onPress={() => setPage('period')}
                            />
                            <Row
                                icon="SettingsIcon"
                                label="Mais filtros"
                                subLabel="Datas, texto, tipo e fixadas"
                                arrow
                                onPress={closing(() => {
                                    setTarget(place)
                                    instance.open?.()
                                })}
                            />
                        </ActionSheetRow.Group>
                        {kind === 'channel' && guildId && (
                            <ActionSheetRow.Group hasIcons>
                                <Row
                                    icon="ServerIcon"
                                    label="Limpar no servidor inteiro"
                                    subLabel="Suas mensagens em todos os canais"
                                    arrow
                                    onPress={() =>
                                        setPlace(
                                            guildPlace(
                                                guildId,
                                                guildName(guildId),
                                            ),
                                        )
                                    }
                                />
                            </ActionSheetRow.Group>
                        )}
                        {(kind === 'dm' || kind === 'group') && channelId && (
                            <ActionSheetRow.Group hasIcons>
                                <Row
                                    icon={
                                        kind === 'dm'
                                            ? 'ChatXIcon'
                                            : 'DoorExitIcon'
                                    }
                                    label={
                                        kind === 'dm'
                                            ? 'Fechar esta DM'
                                            : 'Sair deste grupo'
                                    }
                                    danger={kind === 'group'}
                                    onPress={closing(() =>
                                        instance.actions?.closeConversation(
                                            channelId,
                                            kind === 'group',
                                        ),
                                    )}
                                />
                            </ActionSheetRow.Group>
                        )}
                    </>
                ) : (
                    <>
                        <ActionSheetRow.Group
                            title={
                                page === 'amount'
                                    ? 'Apagar as últimas mensagens'
                                    : 'Apagar por período'
                            }
                            hasIcons
                        >
                            {options(
                                page === 'amount'
                                    ? AmountOptions
                                    : periodOptions(Date.now()),
                            )}
                        </ActionSheetRow.Group>
                        <ActionSheetRow.Group hasIcons>
                            <Row
                                icon="ArrowSmallLeftIcon"
                                label="Voltar"
                                onPress={() => setPage('main')}
                            />
                        </ActionSheetRow.Group>
                    </>
                )}
            </Stack>
        </ActionSheet>
    )
}

export function openActionsSheet(place: Place) {
    ActionSheetActionCreators.hideActionSheet()
    ActionSheetActionCreators.openLazy(
        Promise.resolve({ default: ActionsSheet }),
        SheetKey,
        { place },
    )
}
