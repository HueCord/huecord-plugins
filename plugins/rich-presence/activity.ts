export type ActivityType = 0 | 2 | 3 | 5
export type Timer = 'none' | 'open'

export interface ActivityButton {
    label: string
    url: string
}

export interface Settings {
    enabled: boolean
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

export interface Images {
    large?: string
    small?: string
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
export const AppId = '1584560873710813319'
const MaxUrl = 512
const MaxButtons = 2
const InstanceFlag = 1
const Competing = 5
const FrozenMs = 365 * 24 * 60 * 60 * 1000

export const DefaultSettings: Settings = {
    enabled: false,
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

export const showsTime = (type: ActivityType) => type !== Competing

const isLink = (value: string) => /^https?:\/\/\S+$/i.test(value)

export function buildActivity(
    settings: Settings,
    startedAt: number,
    { large, small }: Images,
): Activity | null {
    const name = clean(settings.name)
    if (!settings.enabled || !name) return null

    const activity: Activity = {
        name,
        type: settings.type,
        application_id: AppId,
        flags: InstanceFlag,
    }

    const details = clean(settings.details)
    const state = clean(settings.state)
    if (details) activity.details = details
    if (state) activity.state = state
    if (showsTime(settings.type))
        activity.timestamps = {
            start: settings.timer === 'open' ? startedAt : startedAt + FrozenMs,
        }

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
