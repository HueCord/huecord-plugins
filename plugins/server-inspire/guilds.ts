import { createdAt, TargetMaxAgeMs } from './plan'

export interface Guild {
    id: string
    name: string
    owner: boolean
}

export const MaxVisible = 15

export function parseGuilds(body: unknown): Guild[] | null {
    if (!Array.isArray(body)) return null
    return body
        .filter(guild => guild?.id && guild.name)
        .map(guild => ({
            id: String(guild.id),
            name: String(guild.name),
            owner: guild.owner === true,
        }))
}

export const targetsOf = (guilds: Guild[], now: number) =>
    guilds.filter(
        ({ id, owner }) => owner && now - createdAt(id) <= TargetMaxAgeMs,
    )

const fold = (text: string) =>
    text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

export function searchGuilds(
    guilds: Guild[],
    query: string,
    exceptId: string | undefined,
) {
    const wanted = fold(query)
    return guilds.filter(
        ({ id, name }) =>
            id !== exceptId && (!wanted || fold(name).includes(wanted)),
    )
}
