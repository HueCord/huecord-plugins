export interface Settings {
    links: boolean
    appLinks: boolean
    files: boolean
}

export const DefaultSettings: Settings = {
    links: true,
    appLinks: false,
    files: true,
}

export function shouldSkipLinkAlert(
    settings: Settings,
    isProtocol: boolean | undefined,
): boolean {
    if (!settings.links) return false
    return isProtocol ? settings.appLinks : true
}

export function shouldSkipFileWarning(settings: Settings): boolean {
    return settings.files
}
