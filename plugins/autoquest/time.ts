export const parseTime = (value: unknown) => {
    const parsed = Date.parse(String(value ?? ''))
    return Number.isFinite(parsed) ? parsed : null
}

const pad = (value: number) => String(value).padStart(2, '0')

export const shortDate = (ms: number) => {
    const date = new Date(ms)
    return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}`
}
