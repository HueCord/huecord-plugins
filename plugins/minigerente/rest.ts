import type { Reply, RequestOptions, RestApi } from './runner'

interface NativeReply {
    status: number
    body: any
    headers?: Record<string, string>
}

export interface NativeHttp {
    get(options: {
        url: string
        query?: Record<string, string>
    }): Promise<NativeReply>
    del(options: { url: string } & RequestOptions): Promise<NativeReply>
}

const toReply = ({ status, body, headers }: NativeReply): Reply =>
    headers ? { status, body, headers } : { status, body }

async function call(request: () => Promise<NativeReply>): Promise<Reply> {
    try {
        return toReply(await request())
    } catch (error: any) {
        return toReply({
            status: Number(error?.status) || 0,
            body: error?.body ?? { message: String(error?.message ?? error) },
            headers: error?.headers,
        })
    }
}

export function createRestApi(http: () => NativeHttp): RestApi {
    return {
        get: (url, query) => call(() => http().get({ url, query })),
        del: (url, options) => call(() => http().del({ url, ...options })),
    }
}
