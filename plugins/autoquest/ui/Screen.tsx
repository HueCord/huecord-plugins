import Page from '@huecord/components/Page'
import TableRowAssetIcon from '@huecord/components/TableRowAssetIcon'
import { ToastActionCreators } from '@huecord/discord/actions'
import { Design } from '@huecord/discord/design'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { ScrollView, View } from 'react-native'
import { accountWarning } from '../block'
import { DefaultSettings, EmptyState } from '../controller'
import { groupQuests } from '../groups'
import { instance } from '../instance'
import { autoStatus, waitingText } from '../status'
import { lazyStyles } from '../styles'
import AccountBanner from './AccountBanner'
import { claimQuest } from './claim'
import { confirmExperimental } from './experimental'
import PaymentSheet from './PaymentSheet'
import QuestCard from './QuestCard'
import type { PluginSettingsComponent } from '@huecord/plugins/types'
import type { ComponentProps } from 'react'
import type { Controller, Settings, State } from '../controller'
import type { QuestGroup as Group } from '../groups'
import type { createPremiumClient } from '../premium'
import type { QuestOrder, QuestStatus } from '../quests'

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

const CollapsedByDefault: ReadonlySet<QuestStatus> = new Set()

const noop = () => () => {}

export const premiumContext: {
    client?: ReturnType<typeof createPremiumClient>
    currentUser?: () => { id: string; username: string } | undefined
} = {}

const useStyles = lazyStyles(() =>
    Design.createStyles({
        sectionHeader: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
        },
    }),
)

function useControllerState(controller: Controller | undefined) {
    return useSyncExternalStore(
        controller?.subscribe ?? noop,
        controller?.getState ?? (() => EmptyState),
    )
}

function QuestGroup({
    group,
    state,
    controller,
    blocked,
    automatic,
}: {
    group: Group
    state: State
    controller: Controller
    blocked: boolean
    automatic: boolean
}) {
    const styles = useStyles()
    const [open, setOpen] = useState(!CollapsedByDefault.has(group.key))
    return (
        <Stack spacing={10}>
            <View style={styles.sectionHeader}>
                <Text variant="heading-md/semibold">
                    {group.title} ({group.quests.length})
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
                group.quests.map(quest => (
                    <QuestCard
                        key={quest.id}
                        quest={quest}
                        running={
                            state.running?.quest.id === quest.id
                                ? state.running
                                : null
                        }
                        disabled={!!state.running || blocked}
                        waiting={
                            automatic
                                ? waitingText(
                                      state.waiting[quest.id],
                                      Date.now(),
                                  )
                                : null
                        }
                        claiming={state.claiming.includes(quest.id)}
                        onStart={() => void controller.start(quest.id)}
                        onCancel={() => controller.cancel()}
                        onClaim={() => void claimQuest(controller, quest)}
                    />
                ))}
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

    useEffect(() => {
        const current = controller?.getState()
        if (current && !current.loading && !current.quests.length)
            void controller?.refresh()
    }, [controller])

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
    const automatic = settings.auto && state.premium && !blocked
    const groups = groupQuests(state.quests, state.running?.quest.id ?? null)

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
                                    : 'Faz as missões de vídeo sozinho, uma logo depois da outra, enquanto o HueCord está aberto. Desliga sozinho se você sair ou trocar de conta.'
                            }
                            value={settings.auto && state.premium}
                            disabled={!state.premium}
                            onValueChange={auto => {
                                controller.setAuto(auto)
                                if (auto) void controller.autoTick()
                            }}
                        />
                        <TableSwitchRow
                            icon={<TableRowAssetIcon name="GiftIcon" />}
                            label="Coletar prêmios automaticamente"
                            subLabel="Resgata em segundo plano, logo que a missão termina. Se o Discord pedir um captcha, ele aparece na tela para você resolver. Prêmios em que é preciso escolher a plataforma continuam no botão Coletar prêmio."
                            value={settings.autoClaim && state.premium}
                            disabled={!state.premium}
                            onValueChange={autoClaim => {
                                controller.setAutoClaim(autoClaim)
                                if (autoClaim) void controller.autoTick()
                            }}
                        />
                    </TableRowGroup>

                    {automatic && (
                        <Text variant="text-sm/medium" color="text-muted">
                            {autoStatus(state, settings.experimental, now)}
                        </Text>
                    )}

                    <TableRowGroup title="Missões de PC e console">
                        <TableSwitchRow
                            icon={<TableRowAssetIcon name="ScreenStreamIcon" />}
                            label="Missões de PC e console (experimental)"
                            subLabel="Mostra as missões de jogar, transmitir e atividades no PC e as de Xbox e PlayStation. Pode desconectar ou limitar sua conta."
                            value={settings.experimental}
                            onValueChange={experimental => {
                                void (async () => {
                                    if (
                                        experimental &&
                                        !(await confirmExperimental())
                                    )
                                        return
                                    if (
                                        !experimental &&
                                        state.running &&
                                        state.running.quest.kind !== 'video'
                                    )
                                        controller.cancel()
                                    await storage.set({ experimental })
                                    void controller.refresh()
                                })()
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
                            automatic={automatic}
                        />
                    ))}

                    {state.elsewhere > 0 && (
                        <Text variant="text-xs/medium" color="text-muted">
                            {elsewhereText(
                                state.elsewhere,
                                settings.experimental,
                            )}
                        </Text>
                    )}
                </Stack>
            </Page>
        </ScrollView>
    )
}

function elsewhereText(count: number, experimental: boolean) {
    const many = count > 1
    const head = many ? `${count} missões não aparecem` : '1 missão não aparece'
    return experimental
        ? `${head} aqui porque só ${many ? 'contam' : 'conta'} dentro do jogo.`
        : `${head} aqui porque ${many ? 'são' : 'é'} de PC, console ou dentro do jogo. Ligue "Missões de PC e console (experimental)" para ver as de PC e console.`
}

export function notify(text: string, ok: boolean) {
    ToastActionCreators.open('AUTOQUEST_RESULT', {
        text,
        variant: ok ? 'success' : 'critical',
    })
}
