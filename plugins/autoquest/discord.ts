import { DesktopUserAgent, desktopHeaders, heartbeatBody } from './desktop'
import { enrollBody, isMobileTask } from './quests'
import type { Quest } from './quests'
import type { QuestApi, Reply } from './runner'

const ApiBase = 'https://discord.com/api/v9'
const TimeoutMs = 20_000
const ActivityScope = 'identify applications.commands applications.entitlements'

export interface NativeHttp {
    get(options: {
        url: string
        query?: Record<string, string>
    }): Promise<{ status: number; body: any }>
    post(options: {
        url: string
        body?: unknown
    }): Promise<{ status: number; body: any }>
}

const toReply = async (
    promise: Promise<{ status: number; body: any }>,
): Promise<Reply> => {
    try {
        const { status, body } = await promise
        return { status, body }
    } catch (error: any) {
        return {
            status: Number(error?.status) || 0,
            body: error?.body ?? { message: String(error?.message ?? error) },
        }
    }
}

async function timedFetch(url: string, init: RequestInit): Promise<Reply> {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), TimeoutMs)
    try {
        const response = await fetch(url, {
            ...init,
            signal: controller.signal,
        })
        const text = await response.text()
        let body: any = null
        try {
            body = text ? JSON.parse(text) : null
        } catch {
            body = { message: text.slice(0, 200) }
        }
        return { status: response.status, body }
    } catch (error: any) {
        return { status: 0, body: { message: String(error?.message ?? error) } }
    } finally {
        clearTimeout(timer)
    }
}

export type DiscordApi = QuestApi & { fetchStanding(): Promise<Reply> }

export function createQuestApi({
    token,
    http,
}: {
    token: () => string
    http: () => NativeHttp
}): DiscordApi {
    const desktop = (method: string, path: string, body?: unknown) =>
        timedFetch(`${ApiBase}${path}`, {
            method,
            headers: desktopHeaders(token()),
            body: body === undefined ? undefined : JSON.stringify(body),
        })

    const send = (quest: Quest, path: string, body: unknown) =>
        isMobileTask(quest.taskType)
            ? toReply(http().post({ url: path, body }))
            : desktop('POST', path, body)

    const findGrant = async (appId: string) => {
        const reply = await desktop(
            'GET',
            `/oauth2/tokens?application_ids=${encodeURIComponent(appId)}`,
        )
        if (reply.status !== 200 || !Array.isArray(reply.body)) return undefined
        return (
            reply.body.find(
                (grant: any) => String(grant?.application?.id) === appId,
            ) ?? null
        )
    }

    async function achievement(quest: Quest, signal: AbortSignal) {
        const appId = quest.applicationId
        if (!appId)
            return {
                ok: false,
                reason: 'Não foi possível identificar o app da atividade',
            }

        const existingGrant = await findGrant(appId)
        try {
            const query = new URLSearchParams({
                client_id: appId,
                response_type: 'code',
                scope: ActivityScope,
                state: '',
            })
            const auth = await desktop('POST', `/oauth2/authorize?${query}`, {
                authorize: true,
                integration_type: 1,
                location_context: {
                    guild_id: '10000',
                    channel_id: '10000',
                    channel_type: 10000,
                },
            })
            const code = String(
                auth.body?.location ?? auth.body?.url ?? '',
            ).match(/[?&]code=([^&#]+)/)?.[1]
            if (!code)
                return {
                    ok: false,
                    reason: `O Discord não autorizou o app da atividade (HTTP ${auth.status})`,
                }
            if (signal.aborted) return { ok: false }

            const ticket = (
                await desktop(
                    'POST',
                    `/applications/${appId}/proxy-tickets`,
                    {},
                )
            ).body?.ticket
            if (!ticket)
                return {
                    ok: false,
                    reason: 'O Discord não liberou o acesso à atividade',
                }

            const host = `${appId}.discordsays.com`
            const headers: Record<string, string> = {
                'content-type': 'application/json',
                'user-agent': DesktopUserAgent,
                'x-auth-token': '',
                'x-discord-quest-id': quest.id,
                'x-discord-activity-id': appId,
                'x-discord-hostname': host,
                referer: `https://${host}/?instance_id=example-cl-instance&platform=desktop&discord_proxy_ticket=${encodeURIComponent(ticket)}`,
            }
            const activity = (route: string, body: unknown) =>
                timedFetch(`https://${host}/.proxy/acf/${route}`, {
                    method: 'POST',
                    headers,
                    body: JSON.stringify(body),
                })

            const acf = await activity('authorize', { code, activityId: appId })
            if (!acf.body?.token)
                return {
                    ok: false,
                    reason: `A atividade recusou a autorização (HTTP ${acf.status})`,
                }
            headers['x-auth-token'] = acf.body.token
            if (signal.aborted) return { ok: false }

            const progress = await activity('quest/progress', {
                progress: Math.max(1, quest.target),
                quest_id: quest.id,
            })
            if (
                progress.status >= 400 ||
                (progress.body?.status && progress.body.status !== 'ok')
            )
                return {
                    ok: false,
                    reason: `A atividade recusou o progresso da conquista (HTTP ${progress.status})`,
                }

            return { ok: true }
        } finally {
            if (existingGrant === null) {
                const grant = await findGrant(appId).catch(() => undefined)
                if (grant?.id)
                    await desktop('DELETE', `/oauth2/tokens/${grant.id}`)
            }
        }
    }

    return {
        enroll: quest =>
            send(quest, `/quests/${quest.id}/enroll`, enrollBody(quest)),
        videoProgress: (quest, timestamp) =>
            send(quest, `/quests/${quest.id}/video-progress`, { timestamp }),
        heartbeat: (quest, terminal) =>
            desktop(
                'POST',
                `/quests/${quest.id}/heartbeat`,
                heartbeatBody(quest, terminal),
            ),
        fetchQuests: () => desktop('GET', '/quests/@me'),
        fetchStanding: () => desktop('GET', '/safety-hub/@me'),
        achievement,
    }
}
