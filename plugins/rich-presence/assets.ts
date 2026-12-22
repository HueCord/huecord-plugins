import { AppId } from './activity'
import { MaxImageUrl, parseImageLink } from './links'
import type { ImageLink } from './links'

export interface NativeHttp {
    post(options: {
        url: string
        body?: unknown
        failImmediatelyWhenRateLimited?: boolean
    }): Promise<{ status: number; body: any }>
}

export type ImageProblem =
    | 'invalid'
    | 'data'
    | 'too-long'
    | 'no-image'
    | 'failed'

export interface ResolvedImage {
    key?: string
    problem?: ImageProblem
    expiresAt?: number
}

const MaxAssetKey = 313
const TimeoutMs = 20_000
const RenewBeforeMs = 60 * 60 * 1000
const ProblemCacheMs = 10 * 60 * 1000

export const previewUrl = (key: string) =>
    `https://media.discordapp.net/${key.slice('mp:'.length)}`

const pathOf = (url: string) => url.split('/').slice(3).join('/')

const asKey = (path: string): ResolvedImage => {
    const key = `mp:${path}`
    return key.length <= MaxAssetKey ? { key } : { problem: 'too-long' }
}

export function createImageResolver(
    http: () => NativeHttp,
    now: () => number = Date.now,
) {
    const cache = new Map<string, { found: ResolvedImage; until: number }>()

    async function post(url: string, body: unknown) {
        let timer: ReturnType<typeof setTimeout> | undefined
        const timeout = new Promise<never>((_, reject) => {
            timer = setTimeout(
                () => reject(new Error('O Discord demorou para responder')),
                TimeoutMs,
            )
        })
        try {
            const reply = await Promise.race([
                http().post({
                    url,
                    body,
                    failImmediatelyWhenRateLimited: true,
                }),
                timeout,
            ])
            if (reply.status !== 200) throw new Error(`HTTP ${reply.status}`)
            return reply.body
        } finally {
            clearTimeout(timer)
        }
    }

    async function external(url: string): Promise<ResolvedImage> {
        const body = await post(`/applications/${AppId}/external-assets`, {
            urls: [url],
        })
        const path = body?.[0]?.external_asset_path
        if (typeof path !== 'string') return { problem: 'failed' }
        return asKey(path)
    }

    async function attachment(url: string): Promise<ResolvedImage> {
        const body = await post('/attachments/refresh-urls', {
            attachment_urls: [url],
        })
        const refreshed = body?.refreshed_urls?.[0]?.refreshed
        if (typeof refreshed !== 'string') return { problem: 'no-image' }
        const expires = Number.parseInt(
            /[?&]ex=([\da-f]+)/i.exec(refreshed)?.[1] ?? '',
            16,
        )
        const found = asKey(pathOf(refreshed).replace(/[?&]+$/, ''))
        return found.key && expires
            ? { ...found, expiresAt: expires * 1000 - RenewBeforeMs }
            : found
    }

    async function page(url: string, nested: boolean): Promise<ResolvedImage> {
        if (nested) return { problem: 'too-long' }
        const body = await post('/unfurler/embed-urls', { urls: [url] })
        const embeds: any[] = Array.isArray(body?.embeds) ? body.embeds : []
        const media = embeds
            .flatMap(embed => [embed?.image, embed?.thumbnail])
            .find(item => typeof item?.url === 'string')
        if (!media) return { problem: 'no-image' }

        const link = parseImageLink(media.url)
        if (link.kind === 'page' && media.url.length <= MaxImageUrl)
            return external(media.url)
        const proxied = typeof media.proxy_url === 'string'
        try {
            const found = await load(link, true)
            if (found.key || !proxied) return found
        } catch (error) {
            if (!proxied) throw error
        }
        return asKey(pathOf(media.proxy_url))
    }

    async function load(
        link: ImageLink,
        nested = false,
    ): Promise<ResolvedImage> {
        switch (link.kind) {
            case 'empty':
                return {}
            case 'invalid':
            case 'data':
                return { problem: link.kind }
            case 'key':
                return asKey(link.key.slice('mp:'.length))
            case 'attachment':
                return attachment(link.url)
            case 'image':
                return external(link.url)
            case 'page':
                return page(link.url, nested)
        }
    }

    return async function resolve(value: unknown): Promise<ResolvedImage> {
        const link = parseImageLink(value)
        if (!('url' in link)) return load(link)

        const cached = cache.get(link.url)
        if (cached && cached.until > now()) return cached.found

        try {
            const found = await load(link)
            if (found.problem !== 'failed')
                cache.set(link.url, {
                    found,
                    until: found.problem
                        ? now() + ProblemCacheMs
                        : (found.expiresAt ?? Number.POSITIVE_INFINITY),
                })
            return found
        } catch {
            return { problem: 'failed' }
        }
    }
}
