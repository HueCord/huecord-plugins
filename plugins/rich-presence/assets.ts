interface NativeHttp {
    post(options: {
        url: string
        body?: unknown
    }): Promise<{ status: number; body: any }>
}

export function createAssetResolver(http: () => NativeHttp) {
    const cache = new Map<string, string>()

    return async function resolve(
        appId: string,
        urls: string[],
    ): Promise<Record<string, string>> {
        const keyOf = (url: string) => `${appId}\n${url}`
        const missing = urls.filter(url => !cache.has(keyOf(url)))

        if (missing.length) {
            try {
                const reply = await http().post({
                    url: `/applications/${appId}/external-assets`,
                    body: { urls: missing },
                })
                if (reply.status === 200 && Array.isArray(reply.body))
                    for (const item of reply.body)
                        if (
                            typeof item?.url === 'string' &&
                            typeof item?.external_asset_path === 'string'
                        )
                            cache.set(
                                keyOf(item.url),
                                `mp:${item.external_asset_path}`,
                            )
            } catch {}
        }

        const result: Record<string, string> = {}
        for (const url of urls) {
            const key = cache.get(keyOf(url))
            if (key) result[url] = key
        }
        return result
    }
}
