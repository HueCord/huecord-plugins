export interface CaptchaBody {
    captcha_key?: unknown
    captcha_service?: string
    captcha_sitekey?: string
    captcha_session_id?: string | null
    captcha_rqdata?: string | null
    captcha_rqtoken?: string | null
}

export interface Challenge {
    id: number
    sitekey: string
    rqdata: string | undefined
    visible: boolean
}

export type Retry = (headers: Record<string, string>) => void
export type Cancel = (error: unknown) => void

interface Options {
    ready(): boolean
    hiddenMs?: number
    visibleMs?: number
}

const HiddenMs = 25_000
const VisibleMs = 4 * 60 * 1000

const OpenMessage = 'open'
const OpenedLog = 'console.log("challenge opened");'
const OpenedReport = `window.ReactNativeWebView.postMessage("${OpenMessage}");`

export const reportOpening = (html: string) =>
    html.includes(OpenedLog)
        ? html.replace(OpenedLog, `${OpenedLog}${OpenedReport}`)
        : null

function headersOf(token: string, body: CaptchaBody) {
    const headers: Record<string, string> = { 'X-Captcha-Key': token }
    if (body.captcha_rqtoken)
        headers['X-Captcha-Rqtoken'] = body.captcha_rqtoken
    if (body.captcha_session_id)
        headers['X-Captcha-Session-Id'] = body.captcha_session_id
    return headers
}

export function createCaptcha({
    ready,
    hiddenMs = HiddenMs,
    visibleMs = VisibleMs,
}: Options) {
    const listeners = new Set<() => void>()
    const hosts: symbol[] = []
    let challenge: Challenge | null = null
    let session: { body: CaptchaBody; retry: Retry; cancel: Cancel } | null =
        null
    let timer: ReturnType<typeof setTimeout> | undefined
    let lastId = 0

    const emit = () => {
        for (const listener of listeners) listener()
    }

    function end() {
        const ended = session
        clearTimeout(timer)
        session = null
        challenge = null
        if (ended) emit()
        return ended
    }

    const useDiscordScreen = () => end()?.retry({})
    const dismiss = () => end()?.cancel(new Error('Verificação cancelada'))

    function reveal() {
        if (!challenge || challenge.visible) return
        challenge = { ...challenge, visible: true }
        clearTimeout(timer)
        timer = setTimeout(dismiss, visibleMs)
        emit()
    }

    return {
        current: () => challenge,
        subscribe(listener: () => void) {
            listeners.add(listener)
            return () => {
                listeners.delete(listener)
            }
        },
        addHost(host: symbol) {
            hosts.push(host)
            emit()
            return () => {
                const wasMain = hosts[0] === host
                hosts.splice(hosts.indexOf(host), 1)
                if (wasMain && !hosts.length) useDiscordScreen()
                emit()
            }
        },
        mainHost: () => hosts[0],
        handle(body: CaptchaBody, retry: Retry, cancel: Cancel) {
            if (
                session ||
                !hosts.length ||
                body.captcha_service !== 'hcaptcha' ||
                !body.captcha_sitekey ||
                !ready()
            )
                return false
            session = { body, retry, cancel }
            challenge = {
                id: ++lastId,
                sitekey: body.captcha_sitekey,
                rqdata: body.captcha_rqdata ?? undefined,
                visible: false,
            }
            timer = setTimeout(useDiscordScreen, hiddenMs)
            emit()
            return true
        },
        reveal,
        message(data: unknown) {
            if (!challenge || typeof data !== 'string' || !data) return
            if (data === OpenMessage) return reveal()
            if (data === 'cancel' && challenge.visible) return dismiss()
            if (data === 'cancel' || data === 'error' || data === 'expired')
                return useDiscordScreen()
            const { body, retry } = end()!
            retry(headersOf(data, body))
        },
        useDiscordScreen,
        dismiss,
    }
}

export type Captcha = ReturnType<typeof createCaptcha>
