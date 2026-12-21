export type ActivityType = 0 | 2 | 3 | 5
export type Timer = 'none' | 'open'

export interface ActivityButton {
    label: string
    url: string
}

export interface Settings {
    enabled: boolean
    appId: string
    type: ActivityType
    name: string
    details: string
    state: string
    largeImage: string
    largeText: string
    smallImage: string
    smallText: string
    buttons: ActivityButton[]
    timer: Timer
}

export interface Activity {
    name: string
    type: ActivityType
    application_id: string
    details?: string
    state?: string
    timestamps?: { start: number }
    assets?: {
        large_image?: string
        large_text?: string
        small_image?: string
        small_text?: string
    }
    buttons?: string[]
    metadata?: { button_urls: string[] }
    flags: number
}

export const ActivityTypes: [ActivityType, string][] = [
    [0, 'Jogando'],
    [2, 'Ouvindo'],
    [3, 'Assistindo'],
    [5, 'Competindo em'],
]

export const MaxText = 128
export const MaxButtonLabel = 32
export const FallbackAppId = '0'
const MaxUrl = 512
const MaxImageUrl = 256
const MaxAssetKey = 313
const MaxButtons = 2
const InstanceFlag = 1
const DiscordCdn =
    /^https:\/\/(?:cdn\.discordapp\.com|media\.discordapp\.net)\/(\S+)$/i

export const DefaultSettings: Settings = {
    enabled: false,
    appId: '',
    type: 0,
    name: '',
    details: '',
    state: '',
    largeImage: '',
    largeText: '',
    smallImage: '',
    smallText: '',
    buttons: [
        { label: '', url: '' },
        { label: '', url: '' },
    ],
    timer: 'open',
}

const clean = (value: unknown, max = MaxText) =>
    typeof value === 'string' ? value.trim().slice(0, max) : ''

const isLink = (value: string) => /^https?:\/\/\S+$/i.test(value)

const isMediaKey = (value: string) => /^mp:\S+$/i.test(value)

export const isAppId = (value: unknown) => /^\d{17,20}$/.test(clean(value))

export const appIdOf = (settings: Settings) =>
    isAppId(settings.appId) ? clean(settings.appId) : FallbackAppId

const images = (settings: Settings) =>
    [settings.largeImage, settings.smallImage]
        .map(value => clean(value, MaxUrl))
        .filter(Boolean)

export const usesImageNames = (settings: Settings) =>
    images(settings).some(value => !isLink(value) && !isMediaKey(value))

function cdnKey(url: string) {
    const path = DiscordCdn.exec(url)?.[1]
    if (!path || path.startsWith('attachments/')) return undefined
    return [`mp:${path}`, `mp:${path.split('?')[0]}`].find(
        key => key.length <= MaxAssetKey,
    )
}

function imageKey(
    value: string,
    hasApp: boolean,
    resolved: Record<string, string>,
) {
    const key = clean(value, MaxUrl)
    if (!key) return undefined
    if (isLink(key)) return cdnKey(key) ?? resolved[key]
    if (isMediaKey(key)) return key.length <= MaxAssetKey ? key : undefined
    return hasApp ? key : undefined
}

export function imagesToResolve(settings: Settings): string[] {
    const links = images(settings).filter(
        value => isLink(value) && value.length <= MaxImageUrl && !cdnKey(value),
    )
    return [...new Set(links)]
}

export function buildActivity(
    settings: Settings,
    startedAt: number,
    resolved: Record<string, string>,
): Activity | null {
    const name = clean(settings.name)
    if (!settings.enabled || !name) return null

    const hasApp = isAppId(settings.appId)
    const activity: Activity = {
        name,
        type: settings.type,
        application_id: appIdOf(settings),
        flags: InstanceFlag,
    }

    const details = clean(settings.details)
    const state = clean(settings.state)
    if (details) activity.details = details
    if (state) activity.state = state
    if (settings.timer === 'open') activity.timestamps = { start: startedAt }

    const large = imageKey(settings.largeImage, hasApp, resolved)
    const small = imageKey(settings.smallImage, hasApp, resolved)
    const assets: NonNullable<Activity['assets']> = {}
    if (large) {
        assets.large_image = large
        const text = clean(settings.largeText)
        if (text) assets.large_text = text
    }
    if (small) {
        assets.small_image = small
        const text = clean(settings.smallText)
        if (text) assets.small_text = text
    }
    if (large || small) activity.assets = assets

    const buttons = (Array.isArray(settings.buttons) ? settings.buttons : [])
        .map(button => ({
            label: clean(button?.label, MaxButtonLabel),
            url: clean(button?.url, MaxUrl),
        }))
        .filter(button => button.label && isLink(button.url))
        .slice(0, MaxButtons)
    if (buttons.length) {
        activity.buttons = buttons.map(button => button.label)
        activity.metadata = { button_urls: buttons.map(button => button.url) }
    }

    return activity
}
