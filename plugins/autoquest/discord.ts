import { claimBody, enrollBody } from './quests'
import type { Quest } from './quests'

export interface Reply {
    status: number
    body: any
}

type Response = Promise<{ status: number; body: any }>

interface RequestOptions {
    url: string
    failImmediatelyWhenRateLimited: true
}

export interface NativeHttp {
    get(options: RequestOptions): Response
    post(options: RequestOptions & { body?: unknown }): Response
}

export interface QuestApi {
    fetchQuests(): Promise<Reply>
    fetchStanding(): Promise<Reply>
    enroll(quest: Quest): Promise<Reply>
    videoProgress(quest: Quest, timestamp: number): Promise<Reply>
    consoleStart(quest: Quest): Promise<Reply>
    consoleStop(quest: Quest): Promise<Reply>
    claimReward(quest: Quest, platform: number): Promise<Reply>
    fetchRewardCode(quest: Quest): Promise<Reply>
}

const TimeoutMs = 30_000

const options = (url: string): RequestOptions => ({
    url,
    failImmediatelyWhenRateLimited: true,
})

async function toReply(
    call: () => Response,
    timeoutMs: number,
): Promise<Reply> {
    let timer: ReturnType<typeof setTimeout> | undefined
    const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(
            () => reject(new Error('O Discord demorou demais para responder')),
            timeoutMs,
        )
    })
    try {
        const { status, body } = await Promise.race([call(), timeout])
        return { status, body }
    } catch (error: any) {
        return {
            status: Number(error?.status) || 0,
            body: error?.body ?? { message: String(error?.message ?? error) },
        }
    } finally {
        clearTimeout(timer)
    }
}

export function createQuestApi(
    http: () => NativeHttp,
    timeoutMs = TimeoutMs,
): QuestApi {
    const get = (url: string) =>
        toReply(() => http().get(options(url)), timeoutMs)
    const post = (url: string, body?: unknown) =>
        toReply(
            () =>
                http().post(
                    body === undefined
                        ? options(url)
                        : { ...options(url), body },
                ),
            timeoutMs,
        )

    return {
        fetchQuests: () => get('/quests/@me'),
        fetchStanding: () => get('/safety-hub/@me'),
        enroll: quest => post(`/quests/${quest.id}/enroll`, enrollBody(quest)),
        videoProgress: (quest, timestamp) =>
            post(`/quests/${quest.id}/video-progress`, { timestamp }),
        consoleStart: quest => post(`/quests/${quest.id}/console/start`),
        consoleStop: quest => post(`/quests/${quest.id}/console/stop`),
        claimReward: (quest, platform) =>
            post(
                `/quests/${quest.id}/claim-reward`,
                claimBody(quest, platform),
            ),
        fetchRewardCode: quest => get(`/quests/${quest.id}/reward-code`),
    }
}
