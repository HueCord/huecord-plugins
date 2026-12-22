import { DesktopEnrollLocation, enrollBody } from './quests'
import type { Reply } from './discord'
import type { Quest } from './quests'

const ApiBase = 'https://discord.com/api/v9'
const TimeoutMs = 20_000
const ClientVersion = '1.0.9236'
const ElectronVersion = '37.6.0'
const ChromeVersion = '138.0.7204.251'
const ClientBuildNumber = 539_951

export const DesktopUserAgent = `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) discord/${ClientVersion} Chrome/${ChromeVersion} Electron/${ElectronVersion} Safari/537.36`

const superProperties = btoa(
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
        browser_user_agent: DesktopUserAgent,
        browser_version: ElectronVersion,
        os_sdk_version: '26100',
        client_build_number: ClientBuildNumber,
        native_build_number: null,
        client_event_source: null,
        client_app_state: 'focused',
    }),
)

export const desktopHeaders = (token: string) => ({
    Authorization: token,
    'Content-Type': 'application/json',
    'User-Agent': DesktopUserAgent,
    'X-Super-Properties': superProperties,
    'X-Discord-Locale': 'pt-BR',
    'X-Discord-Timezone': 'America/Sao_Paulo',
})

type HeartbeatQuest = Pick<Quest, 'id' | 'taskType' | 'applicationId'>

interface HeartbeatTarget {
    stream_key?: string
    application_id?: string
}

function heartbeatTargets({
    id,
    taskType,
    applicationId,
}: HeartbeatQuest): HeartbeatTarget[] {
    const app = applicationId ? { application_id: applicationId } : null
    const call = { stream_key: `call:${id}:1` }
    switch (taskType) {
        case 'STREAM_ON_DESKTOP':
            return [{ ...call, ...app }]
        case 'PLAY_ACTIVITY':
            return [{ stream_key: 'call:1:1' }, ...(app ? [app] : [])]
        default:
            return [...(app ? [app] : []), call]
    }
}

export const heartbeatShapes = (quest: HeartbeatQuest) =>
    heartbeatTargets(quest).length

export const heartbeatBody = (
    quest: HeartbeatQuest,
    terminal: boolean,
    shape = 0,
) => ({ ...heartbeatTargets(quest)[shape], terminal })

export interface DesktopApi {
    enroll(quest: Quest): Promise<Reply>
    heartbeat(quest: Quest, terminal: boolean, shape?: number): Promise<Reply>
}

export function createDesktopApi({
    token,
    fetch,
    timeoutMs = TimeoutMs,
}: {
    token(): string | null | undefined
    fetch: typeof globalThis.fetch
    timeoutMs?: number
}): DesktopApi {
    async function post(path: string, payload: unknown): Promise<Reply> {
        const session = token()
        if (!session)
            return { status: 401, body: { message: 'Sem sessão ativa' } }

        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), timeoutMs)
        try {
            const response = await fetch(`${ApiBase}${path}`, {
                method: 'POST',
                headers: desktopHeaders(session),
                body: JSON.stringify(payload),
                signal: controller.signal,
            })
            const text = await response.text()
            let body: any = null
            try {
                body = text ? JSON.parse(text) : null
            } catch {
                body = { message: text.slice(0, 200) }
            }
            return { status: response.status, body }
        } catch (error: any) {
            return {
                status: 0,
                body: { message: String(error?.message ?? error) },
            }
        } finally {
            clearTimeout(timer)
        }
    }

    return {
        enroll: quest =>
            post(
                `/quests/${quest.id}/enroll`,
                enrollBody(quest, DesktopEnrollLocation),
            ),
        heartbeat: (quest, terminal, shape) =>
            post(
                `/quests/${quest.id}/heartbeat`,
                heartbeatBody(quest, terminal, shape),
            ),
    }
}
