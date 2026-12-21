export interface OwnedGuild {
    id: string
    ownerId?: string | null
}

export function visibleOwnerId(guild: OwnedGuild | null | undefined) {
    return guild?.ownerId ?? undefined
}
