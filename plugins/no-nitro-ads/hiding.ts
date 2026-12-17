export interface Section {
    label: string
    settings: string[]
}

export type Slot = [host: Record<string, unknown>, key: string]

export function withoutSettings<S extends Section>(
    sections: S[],
    hidden: ReadonlySet<string>,
): S[] {
    if (!sections.some(({ settings }) => settings.some(s => hidden.has(s))))
        return sections

    return sections
        .map(section => ({
            ...section,
            settings: section.settings.filter(s => !hidden.has(s)),
        }))
        .filter(({ settings }) => settings.length)
}

const isObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null

function slotOf(host: Record<string, unknown>, key: string): Slot | undefined {
    const value = host[key]
    if (typeof value === 'function') return [host, key]
    if (isObject(value) && typeof value.type === 'function')
        return [value, 'type']
}

export const componentSlot = (module: Record<string, unknown>, name: string) =>
    slotOf(module, 'default') ?? slotOf(module, name)
