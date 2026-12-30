const OptionType = {
    Subcommand: 1,
    SubcommandGroup: 2,
    Integer: 4,
    Boolean: 5,
    User: 6,
    Channel: 7,
    Role: 8,
    Mentionable: 9,
    Number: 10,
    Attachment: 11,
} as const

const ChatInput = 1

const Nested = new Set<number>([
    OptionType.Subcommand,
    OptionType.SubcommandGroup,
])
const Snowflakes = new Set<number>([
    OptionType.User,
    OptionType.Channel,
    OptionType.Role,
    OptionType.Mentionable,
])
const Truthy = new Set(['sim', 'true', 'verdadeiro', 'yes'])
const Falsy = new Set(['não', 'nao', 'false', 'falso', 'no'])

export interface RawOption {
    type: number
    name: string
    name_default?: string | null
    required?: boolean
    options?: RawOption[]
    choices?: {
        name: string
        name_default?: string | null
        value: string | number
    }[]
}

export interface RawCommand {
    id: string
    application_id: string
    version: string
    type?: number
    name: string
    name_default?: string | null
    guild_id?: string | null
    options?: RawOption[]
}

export interface OptionValue {
    type: number
    name: string
    value?: string | number | boolean
    options?: OptionValue[]
}

export interface CommandCall {
    command: RawCommand
    options: OptionValue[]
}

export class CommandError extends Error {}

const realName = (item: { name: string; name_default?: string | null }) =>
    item.name_default ?? item.name

const isNamed = (
    item: { name: string; name_default?: string | null },
    name: string,
) =>
    item.name.toLowerCase() === name.toLowerCase() ||
    item.name_default?.toLowerCase() === name.toLowerCase()

function splitFirst(text: string): [first: string, rest: string] {
    const [, first = '', rest = ''] = /^(\S*)\s*([\s\S]*)$/.exec(text.trim())!
    return [first, rest]
}

function convert(option: RawOption, raw: string) {
    const label = option.name
    if (option.choices?.length) {
        const choice = option.choices.find(
            item => isNamed(item, raw) || String(item.value) === raw,
        )
        if (!choice)
            throw new CommandError(`"${raw}" não é uma escolha de "${label}"`)
        return choice.value
    }
    if (option.type === OptionType.Attachment)
        throw new CommandError(`"${label}" pede um arquivo, o que não dá aqui`)
    if (option.type === OptionType.Boolean) {
        const value = raw.toLowerCase()
        if (Truthy.has(value)) return true
        if (Falsy.has(value)) return false
        throw new CommandError(`"${label}" aceita só sim ou não`)
    }
    if (
        option.type === OptionType.Integer ||
        option.type === OptionType.Number
    ) {
        const value = Number(raw.replace(',', '.'))
        const isValid =
            option.type === OptionType.Integer
                ? Number.isInteger(value)
                : Number.isFinite(value)
        if (!raw || !isValid)
            throw new CommandError(`"${label}" precisa ser um número`)
        return value
    }
    if (Snowflakes.has(option.type)) {
        const id = /^(?:<(?:@[!&]?|#))?(\d{15,21})>?$/.exec(raw)?.[1]
        if (!id) throw new CommandError(`"${label}" precisa do ID`)
        return id
    }
    return raw
}

function parseValues(options: RawOption[], text: string): OptionValue[] {
    const marks = [...text.matchAll(/(?:^|\s)([^\s:]+):/g)]
        .map(match => ({
            option: options.find(option => isNamed(option, match[1]!)),
            start: match.index,
            end: match.index + match[0].length,
        }))
        .filter(mark => mark.option)

    const values: OptionValue[] = []
    const add = (option: RawOption, raw: string) => {
        if (values.some(({ name }) => name === realName(option)))
            throw new CommandError(`"${option.name}" apareceu duas vezes`)
        values.push({
            type: option.type,
            name: realName(option),
            value: convert(option, raw),
        })
    }

    const loose = text.slice(0, marks[0]?.start ?? text.length).trim()
    if (loose) {
        if (options.length !== 1 || marks.length)
            throw new CommandError(
                `não entendi "${loose}". Escreva as opções como nome:valor`,
            )
        add(options[0]!, loose)
    }
    for (const [index, { option, end }] of marks.entries())
        add(option!, text.slice(end, marks[index + 1]?.start).trim())

    const missing = options.find(
        option =>
            option.required &&
            !values.some(({ name }) => name === realName(option)),
    )
    if (missing) throw new CommandError(`falta a opção "${missing.name}"`)
    return values
}

function parseOptions(options: RawOption[], text: string): OptionValue[] {
    const nested = options.filter(({ type }) => Nested.has(type))
    if (!nested.length) return parseValues(options, text)

    const [name, rest] = splitFirst(text)
    const chosen = nested.find(option => isNamed(option, name))
    if (!chosen)
        throw new CommandError(
            `escolha uma parte do comando: ${nested.map(item => item.name).join(', ')}`,
        )
    return [
        {
            type: chosen.type,
            name: realName(chosen),
            options: parseOptions(chosen.options ?? [], rest),
        },
    ]
}

export const commandName = (text: string) =>
    splitFirst(text)[0].replace(/^\//, '')

export function resolveCommand(
    commands: RawCommand[],
    text: string,
): CommandCall | null {
    const [, rest] = splitFirst(text)
    const matches = commands.filter(
        command =>
            (command.type ?? ChatInput) === ChatInput &&
            isNamed(command, commandName(text)),
    )
    let problem: unknown
    for (const command of matches)
        try {
            return {
                command,
                options: parseOptions(command.options ?? [], rest),
            }
        } catch (error) {
            problem ??= error
        }
    if (problem) throw problem
    return null
}

export const interactionBody = (
    { command, options }: CommandCall,
    place: { channelId: string; guildId: string | null },
    sessionId: string,
    nonce: string,
) => ({
    type: 2,
    application_id: command.application_id,
    ...(place.guildId ? { guild_id: place.guildId } : {}),
    channel_id: place.channelId,
    session_id: sessionId,
    data: {
        version: command.version,
        id: command.id,
        ...(command.guild_id ? { guild_id: command.guild_id } : {}),
        name: realName(command),
        type: command.type ?? ChatInput,
        options,
        application_command: command,
        attachments: [],
    },
    nonce,
    analytics_location: 'slash_ui',
})
