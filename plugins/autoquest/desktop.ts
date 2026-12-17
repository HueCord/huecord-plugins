import type { Quest } from './quests'

const ClientVersion = '1.0.9215'
const ElectronVersion = '37.6.0'
const ChromeVersion = '138.0.7204.251'
const ClientBuildNumber = 458_513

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

export const heartbeatBody = (
    quest: Pick<Quest, 'id' | 'taskType' | 'applicationId'>,
    terminal: boolean,
) => ({
    ...(quest.taskType === 'STREAM_ON_DESKTOP'
        ? { stream_key: `guild:0:${quest.id}:0` }
        : {}),
    ...(quest.applicationId ? { application_id: quest.applicationId } : {}),
    terminal,
})
