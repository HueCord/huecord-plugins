import type { House } from './badges'
import type { Launch, ScienceEvent } from './events'

export interface Reply {
    status: number
    body: any
    retryAfterMs?: number
}

type NativeReply = Promise<{ status: number; body: any }>

interface RequestOptions {
    url: string
    failImmediatelyWhenRateLimited: true
}

export interface NativeHttp {
    get(options: RequestOptions): NativeReply
    post(options: RequestOptions & { body?: unknown }): NativeReply
}

export interface DiscordApi {
    me(): Promise<Reply>
    badges(): Promise<Reply>
    joinHouse(house: House): Promise<Reply>
    science(
        launch: Launch,
        analyticsToken: string,
        events: ScienceEvent[],
    ): Promise<Reply>
}

const ScienceUrl = 'https://discord.com/api/v9/science'
const TimeoutMs = 30_000
const ClientVersion = '1.0.9265'
const ElectronVersion = '42.11.15'
const UserAgent = `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) discord/${ClientVersion} Chrome/148.0.7778.280 Electron/${ElectronVersion} Safari/537.36`

const superProperties = ({ launchId, signature, heartbeatId }: Launch) =>
    btoa(
        JSON.stringify({
            os: 'Windows',
            browser: 'Discord Client',
            release_channel: 'stable',
            client_version: ClientVersion,
            os_version: '10.0.26100',
            os_arch: 'x64',
            app_arch: 'x64',
            system_locale: 'pt-BR',
            has_client_mods: false,
            browser_user_agent: UserAgent,
            browser_version: ElectronVersion,
            os_sdk_version: '26100',
            client_build_number: 675_174,
            native_build_number: 96_160,
            client_event_source: null,
            client_app_state: 'focused',
            client_launch_id: launchId,
            launch_signature: signature,
            client_heartbeat_session_id: heartbeatId,
        }),
    )

const failed = (error: any): Reply => ({
    status: Number(error?.status) || 0,
    body: error?.body ?? { message: String(error?.message ?? error) },
})

const options = (url: string): RequestOptions => ({
    url,
    failImmediatelyWhenRateLimited: true,
})

export function createDiscordApi({
    http,
    token,
    fetch,
    timeoutMs = TimeoutMs,
}: {
    http(): NativeHttp
    token(): string | null | undefined
    fetch: typeof globalThis.fetch
    timeoutMs?: number
}): DiscordApi {
    const native = async (call: () => NativeReply): Promise<Reply> => {
        try {
            const { status, body } = await call()
            return { status, body }
        } catch (error) {
            return failed(error)
        }
    }

    return {
        me: () =>
            native(() =>
                http().get(options('/users/@me?with_analytics_token=true')),
            ),
        badges: () => native(() => http().get(options('/users/@me/badges'))),
        joinHouse: house =>
            native(() =>
                http().post({
                    ...options('/hypesquad/online'),
                    body: { house_id: house },
                }),
            ),
        async science(launch, analyticsToken, events) {
            const session = token()
            if (!session)
                return { status: 401, body: { message: 'Sem sessão ativa' } }

            const controller = new AbortController()
            const timer = setTimeout(() => controller.abort(), timeoutMs)
            try {
                const response = await fetch(ScienceUrl, {
                    method: 'POST',
                    headers: {
                        Authorization: session,
                        'Content-Type': 'application/json',
                        'User-Agent': UserAgent,
                        'X-Super-Properties': superProperties(launch),
                        'X-Discord-Locale': 'pt-BR',
                    },
                    body: JSON.stringify({ token: analyticsToken, events }),
                    signal: controller.signal,
                })
                return {
                    status: response.status,
                    body: null,
                    retryAfterMs:
                        Number(response.headers.get('retry-after')) * 1000 ||
                        undefined,
                }
            } catch (error) {
                return failed(error)
            } finally {
                clearTimeout(timer)
            }
        },
    }
}
