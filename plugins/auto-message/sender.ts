import {
    CommandError,
    commandName,
    interactionBody,
    resolveCommand,
} from './command'
import { isCommand, nonceAt } from './entries'
import type { RawCommand } from './command'
import type { Entry, Outcome } from './entries'

const IndexLifetimeMs = 30 * 60 * 1000
const MaxCachedIndexes = 10
const NoAccessCodes = new Set([10003, 50001, 50013])

export interface Reply {
    status: number
    body: any
    headers?: Record<string, string>
}

export interface Deps {
    request(
        method: 'get' | 'post',
        path: string,
        body?: unknown,
    ): Promise<Reply>
    sessionId(): string | null | undefined
    now(): number
}

type Target = Pick<Entry, 'channelId' | 'guildId' | 'text'>

const isOk = ({ status }: Reply) => status >= 200 && status < 300

function retryAfterMs({ body, headers }: Reply) {
    const header = Object.entries(headers ?? {}).find(
        ([name]) => name.toLowerCase() === 'retry-after',
    )?.[1]
    const seconds = Number(body?.retry_after) || Number(header) || 60
    return Math.ceil(seconds * 1000) + 1000
}

export function outcomeOf(reply: Reply): Outcome {
    const { status, body } = reply
    if (isOk(reply)) return { kind: 'sent' }
    if (status === 0 || status >= 500) return { kind: 'offline' }
    if (status === 429) return { kind: 'wait', ms: retryAfterMs(reply) }
    if (body?.captcha_key)
        return {
            kind: 'refused',
            reason: 'o Discord pediu uma verificação. Envie uma mensagem você mesmo e ligue de novo',
        }
    if (status === 401)
        return { kind: 'refused', reason: 'a sessão da conta expirou' }
    if (status === 404 || NoAccessCodes.has(body?.code))
        return {
            kind: 'refused',
            reason: 'você não pode enviar neste canal',
        }
    return {
        kind: 'failed',
        reason: body?.message
            ? `o Discord respondeu "${body.message}"`
            : `o Discord respondeu com o erro ${status}`,
    }
}

export function createSender(deps: Deps) {
    const indexes = new Map<string, { at: number; commands: RawCommand[] }>()

    async function fetchIndex(path: string): Promise<RawCommand[] | Outcome> {
        const cached = indexes.get(path)
        if (cached && deps.now() - cached.at < IndexLifetimeMs)
            return cached.commands

        const reply = await deps.request('get', path)
        if (!isOk(reply)) return outcomeOf(reply)
        const commands = Array.isArray(reply.body?.application_commands)
            ? (reply.body.application_commands as RawCommand[])
            : []
        if (indexes.size >= MaxCachedIndexes)
            indexes.delete(indexes.keys().next().value!)
        indexes.set(path, { at: deps.now(), commands })
        return commands
    }

    async function sendCommand(target: Target): Promise<Outcome> {
        const sessionId = deps.sessionId()
        if (!sessionId) return { kind: 'offline' }

        const place = target.guildId
            ? `/guilds/${target.guildId}`
            : `/channels/${target.channelId}`
        const paths = [
            `${place}/application-command-index`,
            '/users/@me/application-command-index',
        ]
        for (const path of paths) {
            const commands = await fetchIndex(path)
            if (!Array.isArray(commands)) return commands
            const call = resolveCommand(commands, target.text)
            if (!call) continue

            const outcome = outcomeOf(
                await deps.request(
                    'post',
                    '/interactions',
                    interactionBody(
                        call,
                        target,
                        sessionId,
                        nonceAt(deps.now()),
                    ),
                ),
            )
            if (outcome.kind === 'failed') indexes.delete(path)
            return outcome
        }
        return {
            kind: 'refused',
            reason: `não achei o comando /${commandName(target.text)} neste canal`,
        }
    }

    const sendMessage = async ({ channelId, text }: Target) =>
        outcomeOf(
            await deps.request('post', `/channels/${channelId}/messages`, {
                content: text,
                nonce: nonceAt(deps.now()),
                tts: false,
                flags: 0,
            }),
        )

    return {
        async send(target: Target): Promise<Outcome> {
            try {
                return await (isCommand(target.text)
                    ? sendCommand(target)
                    : sendMessage(target))
            } catch (error) {
                return error instanceof CommandError
                    ? { kind: 'refused', reason: error.message }
                    : { kind: 'failed', reason: 'algo deu errado no envio' }
            }
        },
        clear: () => indexes.clear(),
    }
}

export type Sender = ReturnType<typeof createSender>
