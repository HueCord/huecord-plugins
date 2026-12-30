import type { Guild } from './guilds'
import type { Session } from './session'

export const instance: {
    session?: Session
    userId?(): string | undefined
    fetchGuilds?(): Promise<Guild[] | null>
} = {}
