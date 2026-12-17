import { getAssetIdByName } from '@huecord/assets'
import Page from '@huecord/components/Page'
import TableRowAssetIcon from '@huecord/components/TableRowAssetIcon'
import { ToastActionCreators } from '@huecord/discord/actions'
import { Design } from '@huecord/discord/design'
import { useSyncExternalStore } from 'react'
import { ScrollView } from 'react-native'
import { DefaultSettings } from '../controller'
import { instance } from '../instance'
import { taskLabel } from '../quests'
import PaymentSheet from './PaymentSheet'
import ProgressBar from './ProgressBar'
import type { PluginSettingsComponent } from '@huecord/plugins/types'
import type { ComponentProps } from 'react'
import type { Controller, Settings, State } from '../controller'
import type { createPremiumClient } from '../premium'
import type { Quest, QuestOrder } from '../quests'

const {
    Button,
    Card,
    Stack,
    TableRadioGroup,
    TableRadioRow,
    TableRowGroup,
    TableSwitchRow,
    Text,
} = Design

type Props = ComponentProps<PluginSettingsComponent<{ jsonStorage: Settings }>>

const Orders: [QuestOrder, string][] = [
    ['orbs', 'Mais Orbs primeiro'],
    ['expiring', 'As que vencem primeiro'],
    ['fastest', 'As mais rápidas primeiro'],
]

const emptyState: State = {
    quests: [],
    loading: false,
    error: null,
    running: null,
    lastResult: null,
    premium: false,
}
const noop = () => () => {}

const formatDate = (ms: number) =>
    new Date(ms).toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
    })

function useControllerState(controller: Controller | undefined) {
    return useSyncExternalStore(
        controller?.subscribe ?? noop,
        controller?.getState ?? (() => emptyState),
    )
}

export const premiumContext: {
    client?: ReturnType<typeof createPremiumClient>
    currentUser?: () => { id: string; username: string } | undefined
} = {}

function RunningCard({
    controller,
    state,
}: {
    controller: Controller
    state: State
}) {
    const running = state.running!
    const { quest, progress } = running
    return (
        <Card>
            <Stack spacing={10}>
                <Text variant="heading-md/semibold">{quest.name}</Text>
                <Text variant="text-sm/medium" color="text-muted">
                    {taskLabel(quest.taskType, quest.target)} ·{' '}
                    {quest.reward.text}
                </Text>
                <ProgressBar value={progress} max={quest.target} />
                <Text variant="text-xs/medium" color="text-muted">
                    {Math.min(
                        100,
                        Math.floor(
                            (progress / Math.max(1, quest.target)) * 100,
                        ),
                    )}
                    % · mantenha o HueCord aberto
                </Text>
                <Button
                    text="Cancelar"
                    variant="destructive"
                    size="sm"
                    onPress={() => controller.cancel()}
                />
            </Stack>
        </Card>
    )
}

function QuestCard({
    quest,
    controller,
    busy,
}: {
    quest: Quest
    controller: Controller
    busy: boolean
}) {
    return (
        <Card>
            <Stack spacing={8}>
                <Text variant="text-md/semibold">{quest.name}</Text>
                <Text variant="text-sm/medium" color="text-muted">
                    {taskLabel(quest.taskType, quest.target)} ·{' '}
                    {quest.reward.text} · até {formatDate(quest.expiresAt)}
                </Text>
                {quest.progress > 0 && (
                    <ProgressBar value={quest.progress} max={quest.target} />
                )}
                <Button
                    text="Fazer"
                    variant="primary"
                    size="sm"
                    icon={getAssetIdByName('PlayIcon')}
                    disabled={busy}
                    onPress={() => void controller.start(quest.id)}
                />
            </Stack>
        </Card>
    )
}

export default function Screen({ api: { jsonStorage: storage } }: Props) {
    const controller = instance.controller
    const state = useControllerState(controller)
    const settings = { ...DefaultSettings, ...storage.use() }
    const user = premiumContext.currentUser?.()

    if (!controller)
        return (
            <Page>
                <Text variant="text-md/medium">
                    Ative o plugin para ver as missões.
                </Text>
            </Page>
        )

    return (
        <ScrollView>
            <Page>
                <Stack spacing={24}>
                    {state.premium ? (
                        <Card>
                            <Stack spacing={6}>
                                <Text variant="heading-md/semibold">
                                    Premium ativo
                                </Text>
                                <Text
                                    variant="text-sm/medium"
                                    color="text-muted"
                                >
                                    O modo automático está liberado na sua
                                    conta.
                                </Text>
                            </Stack>
                        </Card>
                    ) : (
                        premiumContext.client &&
                        user && (
                            <PaymentSheet
                                client={premiumContext.client}
                                userId={user.id}
                                username={user.username}
                                onPaid={() =>
                                    void controller.checkPremium(true)
                                }
                            />
                        )
                    )}

                    <TableRowGroup title="Modo automático (Premium)">
                        <TableSwitchRow
                            icon={<TableRowAssetIcon name="RetryIcon" />}
                            label="Fazer missões automaticamente"
                            subLabel="Faz as missões novas sozinho, uma por vez, enquanto o HueCord está aberto."
                            value={settings.auto && state.premium}
                            disabled={!state.premium}
                            onValueChange={auto => {
                                storage.set({ auto })
                                if (auto) void controller.autoTick()
                            }}
                        />
                    </TableRowGroup>

                    {state.premium && (
                        <TableRadioGroup
                            title="Prioridade"
                            value={settings.order}
                            onChange={(order: QuestOrder) =>
                                storage.set({ order })
                            }
                        >
                            {Orders.map(([order, label]) => (
                                <TableRadioRow
                                    key={order}
                                    label={label}
                                    value={order}
                                />
                            ))}
                        </TableRadioGroup>
                    )}

                    {state.running && (
                        <RunningCard controller={controller} state={state} />
                    )}

                    {state.lastResult && !state.running && (
                        <Text
                            variant="text-sm/medium"
                            color={
                                state.lastResult.completed
                                    ? 'text-feedback-positive'
                                    : 'text-feedback-critical'
                            }
                        >
                            {state.lastResult.completed
                                ? `Concluída: ${state.lastResult.name}`
                                : `Não concluída: ${state.lastResult.name}${state.lastResult.reason ? ` — ${state.lastResult.reason}` : ''}`}
                        </Text>
                    )}

                    <Stack spacing={12}>
                        <Stack
                            direction="horizontal"
                            spacing={8}
                            style={{
                                alignItems: 'center',
                                justifyContent: 'space-between',
                            }}
                        >
                            <Text variant="heading-md/semibold">
                                Missões disponíveis
                            </Text>
                            <Button
                                text="Atualizar"
                                variant="secondary"
                                size="sm"
                                loading={state.loading}
                                onPress={() => void controller.refresh()}
                            />
                        </Stack>
                        {state.error && (
                            <Text
                                variant="text-sm/medium"
                                color="text-feedback-critical"
                            >
                                {state.error}
                            </Text>
                        )}
                        {!state.loading &&
                            !state.quests.length &&
                            !state.error && (
                                <Text
                                    variant="text-sm/medium"
                                    color="text-muted"
                                >
                                    Nenhuma missão disponível agora.
                                </Text>
                            )}
                        {state.quests
                            .filter(
                                quest => quest.id !== state.running?.quest.id,
                            )
                            .map(quest => (
                                <QuestCard
                                    key={quest.id}
                                    quest={quest}
                                    controller={controller}
                                    busy={!!state.running}
                                />
                            ))}
                    </Stack>
                </Stack>
            </Page>
        </ScrollView>
    )
}

export function notify(text: string, ok: boolean) {
    ToastActionCreators.open('AUTOQUEST_RESULT', {
        text,
        variant: ok ? 'success' : 'critical',
    })
}
