export const parseTime = (value: unknown) => {
    const parsed = Date.parse(String(value ?? ''))
    return Number.isFinite(parsed) ? parsed : null
}

const pad = (value: number) => String(value).padStart(2, '0')

export const shortDate = (ms: number) => {
    const date = new Date(ms)
    return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}`
}

export function clockTime(ms: number, now: number) {
    const date = new Date(ms)
    const time = `às ${pad(date.getHours())}:${pad(date.getMinutes())}`
    return daysLeft(ms, now) === 0 ? time : `em ${shortDate(ms)} ${time}`
}

export function daysLeft(until: number, now: number) {
    const startOfDay = (ms: number) => {
        const date = new Date(ms)
        return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
    }
    return Math.round((startOfDay(until) - startOfDay(now)) / 86_400_000)
}
