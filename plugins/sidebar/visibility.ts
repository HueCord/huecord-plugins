export function toggled(
    hidden: readonly string[],
    id: string,
    shown: boolean,
): string[] {
    const others = hidden.filter(other => other !== id)
    return shown ? others : [...others, id]
}
