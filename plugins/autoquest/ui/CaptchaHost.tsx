import { getAssetIdByName } from '@huecord/assets'
import { Tokens } from '@huecord/discord/common/tokens'
import { Design } from '@huecord/discord/design'
import {
    Component,
    cloneElement,
    useEffect,
    useMemo,
    useState,
    useSyncExternalStore,
} from 'react'
import {
    BackHandler,
    Image,
    Keyboard,
    Pressable,
    StyleSheet,
    View,
} from 'react-native'
import { reportOpening } from '../captcha'
import { findHcaptcha } from '../hcaptcha'
import { instance } from '../instance'
import { lazyStyles } from '../styles'
import type { ReactElement, ReactNode } from 'react'
import type { Captcha, Challenge } from '../captcha'
import type { InlineHcaptcha, PageProps } from '../hcaptcha'

const { Text } = Design

const noop = () => () => {}
const nothing = () => null

const useStyles = lazyStyles(() =>
    Design.createStyles({
        layer: {
            ...StyleSheet.absoluteFillObject,
            backgroundColor: Tokens.default.colors.BACKGROUND_BASE_LOW,
            elevation: 24,
            zIndex: 24,
        },
        hidden: { opacity: 0 },
        header: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            paddingHorizontal: 16,
            paddingVertical: 12,
        },
        title: { flex: 1 },
        close: {
            width: 40,
            height: 40,
            borderRadius: 20,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: Tokens.default.colors.BACKGROUND_MOD_SUBTLE,
        },
        icon: {
            width: 20,
            height: 20,
            tintColor: Tokens.default.colors.ICON_SUBTLE,
        },
        page: { flex: 1 },
    }),
)

class Guard extends Component<{ onError(): void; children: ReactNode }> {
    override state = { failed: false }

    static getDerivedStateFromError() {
        return { failed: true }
    }

    override componentDidCatch() {
        this.props.onError()
    }

    override render() {
        return this.state.failed ? null : this.props.children
    }
}

function Page({
    Hcaptcha,
    captcha,
    challenge,
}: {
    Hcaptcha: InlineHcaptcha
    captcha: Captcha
    challenge: Challenge
}) {
    const widget = Hcaptcha({
        siteKey: challenge.sitekey,
        rqdata: challenge.rqdata,
        backgroundColor: 'transparent',
        onVerify: captcha.message,
        onError: captcha.message,
    })
    const page = (widget.type as (props: object) => ReactElement<PageProps>)(
        widget.props,
    )
    const { source, onMessage } = page.props
    const html = useMemo(() => reportOpening(source.html), [source.html])
    const watched = useMemo(
        () => ({ baseUrl: source.baseUrl, html: html ?? source.html }),
        [source.baseUrl, source.html, html],
    )

    useEffect(() => {
        if (html === null) captcha.reveal()
    }, [html, captcha])

    return cloneElement(page, {
        source: watched,
        onMessage: event =>
            event.nativeEvent.data === 'open'
                ? captcha.reveal()
                : onMessage(event),
    })
}

function ChallengeView({
    captcha,
    challenge,
    top,
}: {
    captcha: Captcha
    challenge: Challenge
    top: number
}) {
    const styles = useStyles()
    const [Hcaptcha] = useState(() => findHcaptcha())
    const { visible } = challenge

    useEffect(() => {
        if (!Hcaptcha) captcha.useDiscordScreen()
    }, [Hcaptcha, captcha])

    useEffect(() => {
        if (!visible) return
        Keyboard.dismiss()
        const back = BackHandler.addEventListener('hardwareBackPress', () => {
            captcha.dismiss()
            return true
        })
        return () => back.remove()
    }, [visible, captcha])

    if (!Hcaptcha) return null

    return (
        <View
            pointerEvents={visible ? 'auto' : 'none'}
            importantForAccessibility={visible ? 'yes' : 'no-hide-descendants'}
            style={[
                styles.layer,
                { paddingTop: top },
                !visible && styles.hidden,
            ]}
        >
            <View style={styles.header}>
                <View style={styles.title}>
                    <Text variant="heading-md/bold">
                        Falta só a verificação
                    </Text>
                    <Text variant="text-sm/medium" color="text-muted">
                        O Discord pediu um captcha para entregar o prêmio.
                    </Text>
                </View>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Fechar a verificação"
                    onPress={captcha.dismiss}
                    style={styles.close}
                >
                    <Image
                        source={getAssetIdByName('XSmallIcon')}
                        style={styles.icon}
                    />
                </Pressable>
            </View>
            <View style={styles.page}>
                <Guard onError={captcha.useDiscordScreen}>
                    <Page
                        Hcaptcha={Hcaptcha}
                        captcha={captcha}
                        challenge={challenge}
                    />
                </Guard>
            </View>
        </View>
    )
}

export default function CaptchaHost({ top = 0 }: { top?: number }) {
    const captcha = instance.captcha
    const [host] = useState(() => Symbol('autoquest.captcha'))
    const challenge = useSyncExternalStore(
        captcha?.subscribe ?? noop,
        captcha?.current ?? nothing,
    )

    useEffect(() => captcha?.addHost(host), [captcha, host])

    if (!captcha || !challenge || captcha.mainHost() !== host) return null
    return (
        <ChallengeView
            key={challenge.id}
            captcha={captcha}
            challenge={challenge}
            top={top}
        />
    )
}
