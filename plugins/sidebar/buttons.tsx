import { getAssetIdByName } from '@huecord/assets'
import { ToastActionCreators } from '@huecord/discord/actions'
import { Tokens } from '@huecord/discord/common/tokens'
import { Design } from '@huecord/discord/design'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { StyleSheet, View } from 'react-native'
import { badgeText } from './badge'
import { getComponentName, isComponent } from './guards'
import {
    acquireButtonId,
    hasFavorites,
    releaseButton,
    reportButtonHeight,
} from './layout'
import { useRowKind } from './row'
import { lazyStyles } from './styles'
import type { LayoutChangeEvent } from 'react-native'
import type { AnyComponent, AnyProps } from './guards'
import type { Registry, SidebarButton } from './registry'

const { IconButton, Text } = Design

const EntryComponentName = 'GuildsBarAnimatedItemWrapper'
const ContainerMarginTop = 6
const ContainerMarginBottom = 2

const useStyles = lazyStyles(() =>
    Design.createStyles({
        badge: {
            position: 'absolute',
            top: -4,
            right: -6,
            minWidth: 18,
            height: 18,
            paddingHorizontal: 4,
            borderRadius: 9,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: Tokens.default.colors.STATUS_DANGER,
            borderWidth: 2,
            borderColor: Tokens.default.colors.BACKGROUND_BASE_LOWEST,
        },
        badgeText: { color: '#FFFFFF' },
    }),
)

function Badge({ use }: { use: () => number | null }) {
    const styles = useStyles()
    const text = badgeText(use())
    if (!text) return null
    return (
        <View style={styles.badge} pointerEvents="none">
            <Text variant="text-xxs/bold" style={styles.badgeText}>
                {text}
            </Text>
        </View>
    )
}

function run(button: SidebarButton, action: () => void) {
    try {
        action()
    } catch (error) {
        ToastActionCreators.open('SIDEBAR_BUTTON_ERROR', {
            text: `${button.label}: ${error instanceof Error ? error.message : String(error)}`,
            variant: 'critical',
        })
    }
}

function SidebarItem({
    button,
    onManage,
}: {
    button: SidebarButton
    onManage(): void
}) {
    const icon = getAssetIdByName(button.icon) ?? getAssetIdByName('AppsIcon')
    return (
        <View>
            <IconButton
                accessibilityLabel={button.label}
                variant="secondary"
                size="md"
                icon={icon!}
                onPress={() => run(button, button.onPress)}
                onLongPress={() => run(button, onManage)}
            />
            {button.useBadge && <Badge use={button.useBadge} />}
        </View>
    )
}

function SidebarButtons({
    registry,
    onManage,
}: {
    registry: Registry
    onManage(): void
}) {
    const id = useButtonId()
    const buttons = useSyncExternalStore(registry.subscribe, registry.list)

    useEffect(() => {
        if (!buttons.length) reportButtonHeight(id, 0)
    }, [buttons.length, id])

    if (!buttons.length) return null

    const onLayout = (event: LayoutChangeEvent) => {
        const { height } = event.nativeEvent.layout
        reportButtonHeight(
            id,
            height + ContainerMarginTop + ContainerMarginBottom,
        )
    }

    return (
        <View style={styles.container} onLayout={onLayout}>
            {buttons.map(button => (
                <SidebarItem
                    key={button.id}
                    button={button}
                    onManage={onManage}
                />
            ))}
        </View>
    )
}

function useButtonId(): number {
    const [id] = useState(acquireButtonId)

    useEffect(() => () => releaseButton(id), [id])

    return id
}

export function createEntryPatcher(registry: Registry, onManage: () => void) {
    const wrappers = new WeakMap<object, AnyComponent>()
    const wrapperTypes = new WeakSet<object>()
    let renderingWrapper = false

    function wrap(Original: AnyComponent): AnyComponent {
        const existing = wrappers.get(Original)
        if (existing) return existing

        function SidebarEntryWrapper(props: AnyProps) {
            renderingWrapper = true
            try {
                const kind = useRowKind()
                const showButtons =
                    kind === 'favorites' || (kind === 'dms' && !hasFavorites())

                return (
                    <>
                        <Original {...props} />
                        {showButtons ? (
                            <SidebarButtons
                                registry={registry}
                                onManage={onManage}
                            />
                        ) : null}
                    </>
                )
            } finally {
                renderingWrapper = false
            }
        }

        wrappers.set(Original, SidebarEntryWrapper)
        wrapperTypes.add(SidebarEntryWrapper)
        return SidebarEntryWrapper
    }

    function isEntryType(type: unknown): type is AnyComponent {
        return (
            !renderingWrapper &&
            isComponent(type) &&
            !wrapperTypes.has(type) &&
            getComponentName(type) === EntryComponentName
        )
    }

    return function patchEntry<Args extends [unknown, unknown?, ...unknown[]]>(
        args: Args,
    ): Args {
        const [type] = args
        if (!isEntryType(type)) return args

        args[0] = wrap(type)
        return args
    }
}

const styles = StyleSheet.create({
    container: {
        alignItems: 'center',
        gap: 8,
        marginBottom: ContainerMarginBottom,
        marginTop: ContainerMarginTop,
    },
})
