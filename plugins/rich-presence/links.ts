export type ImageLink =
    | { kind: 'empty' | 'invalid' | 'data' }
    | { kind: 'key'; key: string }
    | { kind: 'attachment' | 'image' | 'page'; url: string }

export const MaxImageUrl = 256

const MaxUnwraps = 3

const LinkInText = /https?:\/\/[^\s<>"'`]+/i
const BareLink = /^(?:[a-z0-9-]+\.)+[a-z]{2,}\/\S+$/i
const ImagePath = /\.(?:png|jpe?g|gif|webp|avif|bmp|svg|ico|tiff?)$/i
const PagePath = /^\/wiki\//i
const ImageHost =
    /(?:^|\.)(?:gstatic\.com|googleusercontent\.com|ggpht\.com|twimg\.com|pinimg\.com|media-amazon\.com|unsplash\.com|scdn\.co|ytimg\.com)$/i
const GoogleHost = /(?:^|\.)google\.[a-z.]+$/i
const DiscordHost = /^(?:cdn\.discordapp\.com|media\.discordapp\.net)$/i
const DiscordProxyHost = /^images-ext-\d+\.discordapp\.net$/i
const ImgurPage = /^\/([a-z0-9]{5,8})$/i
const DriveFile = /^\/file\/d\/([\w-]+)/

const Tracking =
    /^(?:utm_.*|mtm_.*|ga_.*|_ga|_gl|gs_l|fbclid|gclid|dclid|gbraid|wbraid|yclid|twclid|ttclid|msclkid|igshid|igsh|srsltid|mc_(?:eid|cid|tc)|mkt_tok|_hsenc|_hsmi|__hs.*|ref_?|ref_src|ref_url|referrer|spm|si|ved|usg|psig|ust|cmpid|_openstat|vero_.*|oly_.*|wickedid|s_cid)$/i

interface Parts {
    host: string
    path: string
    query: string[]
}

function decode(value: string) {
    try {
        return decodeURIComponent(value.replace(/\+/g, ' '))
    } catch {
        return value
    }
}

function split(url: string): Parts | undefined {
    const match = /^https?:\/\/([^/?#]+)([^?#]*)(?:\?([^#]*))?/i.exec(url)
    if (!match) return undefined
    return {
        host: match[1]!.toLowerCase(),
        path: match[2]!,
        query: (match[3] ?? '').split('&').filter(Boolean),
    }
}

const nameOf = (pair: string) => pair.split('=')[0]!

function param(query: string[], name: string) {
    const pair = query.find(entry => nameOf(entry) === name)
    return pair === undefined ? undefined : decode(pair.slice(name.length + 1))
}

function findLink(text: string) {
    const found = LinkInText.exec(text)?.[0]
    if (found) return found.replace(/[)\],.;]+$/, '')
    return BareLink.test(text) ? `https://${text}` : undefined
}

function unwrap(url: string): string {
    let current = url
    for (let i = 0; i < MaxUnwraps; i++) {
        const parts = split(current)
        if (!parts) return current
        const names = GoogleHost.test(parts.host)
            ? ['imgurl', 'url', 'q']
            : ['imgurl', 'mediaurl']
        const inner = names
            .map(name => param(parts.query, name))
            .find(value => value && /^https?:\/\//i.test(value))
        if (!inner) return current
        current = inner
    }
    return current
}

function direct({ host, path, query }: Parts): Parts {
    const bare = host.replace(/^(?:www|m)\./, '')
    if (bare === 'imgur.com') {
        const id = ImgurPage.exec(path)?.[1]
        if (id) return { host: 'i.imgur.com', path: `/${id}.png`, query: [] }
    }
    if (bare === 'i.imgur.com')
        return { host, path: path.replace(/\.gifv$/i, '.gif'), query }
    if (bare === 'github.com')
        return { host, path: path.replace('/blob/', '/raw/'), query }
    if (bare === 'drive.google.com') {
        const id = DriveFile.exec(path)?.[1] ?? param(query, 'id')
        if (id)
            return {
                host: 'lh3.googleusercontent.com',
                path: `/d/${id}`,
                query: [],
            }
    }
    if (bare === 'dropbox.com')
        return {
            host,
            path,
            query: [...query.filter(pair => nameOf(pair) !== 'dl'), 'raw=1'],
        }
    return { host, path, query }
}

const join = ({ host, path, query }: Parts) =>
    `https://${host}${path}${query.length ? `?${query.join('&')}` : ''}`

export function parseImageLink(value: unknown): ImageLink {
    const text = typeof value === 'string' ? value.trim() : ''
    if (!text) return { kind: 'empty' }
    if (/^mp:\S+$/i.test(text)) return { kind: 'key', key: text }
    if (/^data:/i.test(text)) return { kind: 'data' }

    const found = findLink(text)
    const link = found && unwrap(found)
    const original = link ? split(link) : undefined
    if (!link || !original) return { kind: 'invalid' }

    if (DiscordProxyHost.test(original.host))
        return {
            kind: 'key',
            key: `mp:${join(original).split('/').slice(3).join('/')}`,
        }

    if (DiscordHost.test(original.host)) {
        const path = original.path.slice(1)
        if (path.startsWith('attachments/'))
            return {
                kind: 'attachment',
                url: `https://cdn.discordapp.com/${path}`,
            }
        const query = original.query.join('&')
        return { kind: 'key', key: `mp:${path}${query ? `?${query}` : ''}` }
    }

    const parts = direct({
        ...original,
        query: original.query.filter(pair => !Tracking.test(nameOf(pair))),
    })
    const plain = /^http:/i.test(link) && parts.host === original.host
    const url = plain ? join(parts).replace(/^https/, 'http') : join(parts)
    const hasImagePath =
        ImagePath.test(parts.path) && !PagePath.test(parts.path)

    if (
        !hasImagePath &&
        !ImageHost.test(parts.host) &&
        !parts.query.includes('raw=1')
    )
        return { kind: 'page', url }
    if (url.length <= MaxImageUrl) return { kind: 'image', url }

    const short = url.split('?')[0]!
    return hasImagePath && short.length <= MaxImageUrl
        ? { kind: 'image', url: short }
        : { kind: 'page', url }
}
