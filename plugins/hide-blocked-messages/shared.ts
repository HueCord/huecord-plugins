export interface Settings {
    blocked: boolean
    ignored: boolean
    replies: boolean
    typing: boolean
}

export const DefaultSettings: Settings = {
    blocked: true,
    ignored: true,
    replies: false,
    typing: true,
}
