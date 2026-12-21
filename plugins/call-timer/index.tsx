import { Design } from '@huecord/discord/design'
import { getModuleWithImportedPath } from '@huecord/discord/utils/modules/finders'
import { after } from '@huecord/patcher'
import { useSyncExternalStore } from 'react'
import { View } from 'react-native'
import { elapsedText, subscribe, unwatch, watch } from './tracker'
import type { ReactNode } from 'react'

interface MemoComponent {
    type: (...args: unknown[]) => ReactNode
}

interface TitleButtonModule {
    default?: Partial<MemoComponent>
}

const TitleButtonPath =
    'modules/voice_panel/native/shared/VoicePanelTitleButton.tsx'

const styles = {
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        flexShrink: 1,
        gap: 8,
    },
    title: { flexShrink: 1 },
} as const

function CallTimerBadge() {
    const text = useSyncExternalStore(subscribe, elapsedText)
    if (!text) return null

    return (
        <Design.Text
            variant="text-sm/semibold"
            color="mobile-text-heading-primary"
            tabularNumbers
            accessibilityLabel={`Tempo na chamada: ${text}`}
        >
            {text}
        </Design.Text>
    )
}

export default plugin({
    start({ cleanup, plugin }) {
        watch()
        cleanup(unwatch)

        cleanup(
            getModuleWithImportedPath<TitleButtonModule>(
                TitleButtonPath,
                module => {
                    const memo = module.default
                    if (typeof memo?.type !== 'function')
                        return plugin.reportError(
                            'Não foi possível encontrar o título do painel de voz',
                        )

                    cleanup(
                        after(memo as MemoComponent, 'type', result =>
                            result == null ? (
                                result
                            ) : (
                                <View style={styles.row}>
                                    <View style={styles.title}>{result}</View>
                                    <CallTimerBadge />
                                </View>
                            ),
                        ),
                    )
                },
            ),
        )
    },
})
