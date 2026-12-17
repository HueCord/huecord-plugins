import Page from '@huecord/components/Page'
import TableRowAssetIcon from '@huecord/components/TableRowAssetIcon'
import { ToastActionCreators } from '@huecord/discord/actions'
import { Design } from '@huecord/discord/design'
import { useState, useSyncExternalStore } from 'react'
import { ScrollView, View } from 'react-native'
import { accountWarning } from '../block'
import { groupCatalog } from '../catalog'
import { DefaultSettings } from '../controller'
import { instance } from '../instance'
import AccountBanner from './AccountBanner'
import PaymentSheet from './PaymentSheet'
import QuestCard from './QuestCard'
import type { PluginSettingsComponent } from '@huecord/plugins/types'
import type { ComponentProps } from 'react'
import type { CatalogGroup, GroupKey } from '../catalog'
import type { Controller, Settings, State } from '../controller'
import type { createPremiumClient } from '../premium'
import type { QuestOrder } from '../quests'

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

const CollapsedByDefault: ReadonlySet<GroupKey> = new Set([
    'completed',
    'unavailable',
])

const emptyState: State = {
    quests: [],
    entries: [],
    account: { blockedUntil: null, standing: null, suspended: false },
    loading: false,
    error: null,
    running: null,
    lastResult: null,
    premium: false,
}
const noop = () => () => {}

export const premiumContext: {
    client?: ReturnType<typeof createPremiumClient>
    currentUser?: () => { id: string; username: string } | undefined
} = {}

const useStyles = Design.createStyles({
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
})

function useControllerState(controller: Controller | undefined) {
    return useSyncExternalStore(
        controller?.subscribe ?? noop,
        controller?.getState ?? (() => emptyState),
    )
}

function QuestGroup({
    group,
    state,
    controller,
    blocked,
}: {
    group: CatalogGroup
    state: State
    controller: Controller
    blocked: boolean
}) {
    const styles = useStyles()
    const [open, setOpen] = useState(!CollapsedByDefault.has(group.key))
    return (
        <Stack spacing={10}>
            <View style={styles.sectionHeader}>
                <Text variant="heading-md/semibold">
                    {group.title} ({group.entries.length})
                </Text>
                {CollapsedByDefault.has(group.key) && (
                    <Button
                        text={open ? 'Esconder' : 'Mostrar'}
                        variant="secondary"
                        size="sm"
                        onPress={() => setOpen(!open)}
                    />
                )}
            </View>
            {open &&
                group.entries.map(entry => {
                    const running =
                        state.running?.quest.id === entry.id
                            ? state.running
                            : null
                    return (
                        <QuestCard
                            key={entry.id}
                            entry={entry}
                            running={running}
                            disabled={!!state.running || blocked}
                            onStart={() => void controller.start(entry.id)}
                            onCancel={() => controller.cancel()}
                        />
                    )
                })}
        </Stack>
    )
}

function PremiumSection({
    state,
    controller,
}: {
    state: State
    controller: Controller
}) {
    const user = premiumContext.currentUser?.()
    if (state.premium)
        return (
            <Card>
                <Stack spacing={6}>
                    <Text variant="heading-md/semibold">Premium ativo</Text>
                    <Text variant="text-sm/medium" color="text-muted">
                        O modo automático está liberado na sua conta.
                    </Text>
                </Stack>
            </Card>
        )
    if (!premiumContext.client || !user) return null
    return (
        <PaymentSheet
            client={premiumContext.client}
            userId={user.id}
            username={user.username}
            onPaid={() => void controller.checkPremium(true)}
        />
    )
}

export default function Screen({ api: { jsonStorage: storage } }: Props) {
    const controller = instance.controller
    const state = useControllerState(controller)
    const settings = { ...DefaultSettings, ...storage.use() }
    const styles = useStyles()

    if (!controller)
        return (
            <Page>
                <Text variant="text-md/medium">
                    Ative o plugin para ver as missões.
                </Text>
            </Page>
        )

    const now = Date.now()
    const warning = accountWarning(state.account, now)
    const blocked = warning?.level === 'critical'
    const groups = groupCatalog(state.entries, state.running?.quest.id ?? null)

    return (
        <ScrollView>
            <Page>
                <Stack spacing={24}>
                    {warning && <AccountBanner warning={warning} />}

                    <PremiumSection state={state} controller={controller} />

                    <TableRowGroup title="Modo automático (Premium)">
                        <TableSwitchRow
                            icon={<TableRowAssetIcon name="RetryIcon" />}
                            label="Fazer missões automaticamente"
                            subLabel={
                                blocked
                                    ? 'Parado enquanto a conta estiver bloqueada.'
                                    : 'Faz as missões novas sozinho, uma por vez, enquanto o HueCord está aberto.'
                            }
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

                    <View style={styles.sectionHeader}>
                        <Text variant="heading-lg/bold">Missões</Text>
                        <Button
                            text="Atualizar"
                            variant="secondary"
                            size="sm"
                            loading={state.loading}
                            disabled={state.loading}
                            onPress={() => {
                                void controller.refresh()
                                void controller.checkStanding(true)
                            }}
                        />
                    </View>

                    {state.error && (
                        <Text
                            variant="text-sm/medium"
                            color="text-feedback-critical"
                        >
                            {state.error}
                        </Text>
                    )}
                    {!state.loading && !groups.length && !state.error && (
                        <Text variant="text-sm/medium" color="text-muted">
                            Nenhuma missão disponível agora.
                        </Text>
                    )}

                    {groups.map(group => (
                        <QuestGroup
                            key={group.key}
                            group={group}
                            state={state}
                            controller={controller}
                            blocked={blocked}
                        />
                    ))}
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
