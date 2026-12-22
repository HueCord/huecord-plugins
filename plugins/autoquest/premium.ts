export const PremiumApiUrl = 'https://huecord.squareweb.app'
export const PremiumPrice = 'R$ 15,00'
const RequestTimeoutMs = 15_000

export const PremiumCacheMs = 24 * 60 * 60 * 1000

export type PaymentStatus = 'pending' | 'paid' | 'review' | 'expired' | 'failed'

export interface Payment {
    id: string
    status: PaymentStatus
    amount: number
    expiresAt: number
    premium: boolean
    copyPaste?: string | null
    qrCodeBase64?: string | null
}

export interface PremiumCache {
    userId: string
    premium: boolean
    checkedAt: number
}

const ErrorMessages: Record<string, string> = {
    ALREADY_PREMIUM: 'Você já tem o Premium vitalício',
    RATE_LIMITED: 'Muitas tentativas. Espere alguns minutos e tente de novo',
    PAYMENT_PROVIDER_ERROR:
        'O serviço de pagamento não respondeu. Tente de novo em instantes',
    PAYMENT_NOT_FOUND: 'Pagamento não encontrado',
}

export const isPremiumCacheValid = (
    cache: PremiumCache | undefined,
    userId: string,
    now: number,
) =>
    !!cache && cache.userId === userId && now - cache.checkedAt < PremiumCacheMs

export function createPremiumClient(
    baseUrl: string,
    fetch: typeof globalThis.fetch = globalThis.fetch,
    timeoutMs = RequestTimeoutMs,
) {
    const base = baseUrl.replace(/\/+$/, '')

    async function request<T>(path: string, init?: RequestInit): Promise<T> {
        const abort = new AbortController()
        const timer = setTimeout(() => abort.abort(), timeoutMs)
        let response: Response
        try {
            response = await fetch(`${base}${path}`, {
                ...init,
                signal: abort.signal,
                headers: {
                    'content-type': 'application/json',
                    ...init?.headers,
                },
            })
        } catch {
            throw new Error(
                'Sem conexão com o servidor do HueCord. Confira a internet e tente de novo',
            )
        } finally {
            clearTimeout(timer)
        }
        const data = (await response.json().catch(() => null)) as any
        if (!response.ok)
            throw new Error(
                ErrorMessages[data?.error] ??
                    `O servidor do HueCord respondeu HTTP ${response.status}`,
            )
        return data as T
    }

    return {
        isPremium: async (userId: string) =>
            (await request<{ premium: boolean }>(`/premium/${userId}`))
                .premium === true,

        checkout: (userId: string, username: string) =>
            request<Payment>('/checkout', {
                method: 'POST',
                body: JSON.stringify({ userId, username }),
            }),

        payment: (id: string) =>
            request<Payment>(`/checkout/${encodeURIComponent(id)}`),
    }
}
