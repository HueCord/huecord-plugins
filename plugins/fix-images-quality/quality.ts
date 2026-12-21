export interface Settings {
    wifiOnly: boolean
    lossless: boolean
}

export interface QualityOptions {
    lossless: boolean
}

export const DefaultSettings: Settings = {
    wifiOnly: false,
    lossless: true,
}

const ProxiedMedia =
    /^https?:\/\/(?:media\.discordapp\.net\/(?:attachments|ephemeral-attachments)|images-ext-\d+\.discordapp\.net\/external)\//i

const SizeParams = new Set(['width', 'height'])

const QualityParam = 'quality'

const LosslessParam = `${QualityParam}=lossless`

const FastConnections = new Set(['wifi', 'ethernet'])

export function isProxiedMedia(url: string): boolean {
    return typeof url === 'string' && ProxiedMedia.test(url)
}

function splitOnce(text: string, separator: string): [string, string | null] {
    const index = text.indexOf(separator)
    return index === -1
        ? [text, null]
        : [text.slice(0, index), text.slice(index + 1)]
}

function paramName(pair: string): string {
    return splitOnce(pair, '=')[0].toLowerCase()
}

export function toOriginalQuality(
    url: string,
    options: QualityOptions,
): string {
    if (!isProxiedMedia(url)) return url

    const [withoutHash, hash] = splitOnce(url, '#')
    const [base, query] = splitOnce(withoutHash, '?')

    const pairs = (query ?? '').split('&').filter(pair => {
        if (!pair) return false
        const name = paramName(pair)
        if (SizeParams.has(name)) return false
        return !(options.lossless && name === QualityParam)
    })
    if (options.lossless) pairs.push(LosslessParam)

    const search = pairs.length ? `?${pairs.join('&')}` : ''
    const fragment = hash === null ? '' : `#${hash}`
    return base + search + fragment
}

export function canUseOriginal(
    settings: Settings,
    connection: string | undefined,
): boolean {
    if (!settings.wifiOnly) return true
    return connection !== undefined && FastConnections.has(connection)
}
