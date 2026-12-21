export interface MemberColors {
    colorString?: string | null
    colorStrings?: {
        primaryColor?: string | null
        secondaryColor?: string | null
        tertiaryColor?: string | null
    } | null
}

export interface MentionGradient {
    primaryColor: number
    secondaryColor: number
    tertiaryColor?: number
}

export interface MentionColor {
    roleColor: number
    roleColors?: MentionGradient
}

const HexColor = /^#?([0-9a-f]{6})$/i

export function parseHexColor(value: string | null | undefined) {
    const match = value ? HexColor.exec(value) : null
    if (!match) return

    const color = Number.parseInt(match[1]!, 16)
    return color > 0 ? color : undefined
}

export function nameColorOf(member: MemberColors | null | undefined) {
    if (!member) return

    for (const value of [member.colorString, member.colorStrings?.primaryColor])
        if (parseHexColor(value) !== undefined) return value!
}

export function mentionColorOf(
    member: MemberColors | null | undefined,
): MentionColor | undefined {
    const roleColor = parseHexColor(nameColorOf(member))
    if (roleColor === undefined) return

    const secondaryColor = parseHexColor(member?.colorStrings?.secondaryColor)
    if (secondaryColor === undefined) return { roleColor }

    const roleColors: MentionGradient = {
        primaryColor: roleColor,
        secondaryColor,
    }

    const tertiaryColor = parseHexColor(member?.colorStrings?.tertiaryColor)
    if (tertiaryColor !== undefined) roleColors.tertiaryColor = tertiaryColor

    return { roleColor, roleColors }
}
