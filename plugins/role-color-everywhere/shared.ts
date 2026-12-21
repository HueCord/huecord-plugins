export interface Settings {
    mentions: boolean
    typing: boolean
    voice: boolean
    reactions: boolean
}

export const DefaultSettings: Settings = {
    mentions: true,
    typing: true,
    voice: true,
    reactions: true,
}
