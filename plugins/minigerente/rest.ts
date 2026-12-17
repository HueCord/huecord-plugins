import type { Reply, RestApi } from './runner'

export interface NativeHttp {
    get(options: {
        url: string
        query?: Record<string, string>
    }): Promise<{ status: number; body: any }>
    del(options: {
        url: string
        query?: Record<string, string>
        body?: unknown
    }): Promise<{ status: number; body: any }>
}

async function toReply(
    call: () => Promise<{ status: number; body: any }>,
): Promise<Reply> {
    try {
        const { status, body } = await call()
        return { status, body }
    } catch (error: any) {
        return {
            status: Number(error?.status) || 0,
            body: error?.body ?? { message: String(error?.message ?? error) },
        }
    }
}

export function createRestApi(http: () => NativeHttp): RestApi {
    return {
        get: (url, query) => toReply(() => http().get({ url, query })),
        del: (url, options) => toReply(() => http().del({ url, ...options })),
    }
}
