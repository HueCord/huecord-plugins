export const MAX_LEN = 1024

export function normalizeLength(value: unknown): number | undefined {
    const length = Math.floor(Math.min(Number(value), MAX_LEN))
    return length > 0 ? length : undefined
}

export function randomName(charset: string, length: number) {
    const bytes = crypto.getRandomValues(new Uint8Array(length))
    let name = ''
    for (const byte of bytes) name += charset[byte % charset.length]
    return name
}
