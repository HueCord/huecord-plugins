import type { Method, Reply } from './runner'

interface NativeRequest {
    url: string
    body?: unknown
}

export type NativeHttp = Record<
    Method,
    (request: NativeRequest) => Promise<Reply>
>

export async function sendRequest(
    http: NativeHttp,
    method: Method,
    url: string,
    body?: unknown,
): Promise<Reply> {
    try {
        const reply = await http[method](
            body === undefined ? { url } : { url, body },
        )
        return {
            status: reply.status,
            body: reply.body,
            headers: reply.headers,
        }
    } catch (error: any) {
        return {
            status: Number(error?.status) || 0,
            body: error?.body ?? { message: String(error?.message ?? error) },
            headers: error?.headers,
        }
    }
}
