export interface IndexPlugin {
    name: string
    description: string
    author: string
    contributors?: string[]
    channels: Record<string, string>
}

export interface TableRow {
    path: string
    plugin: IndexPlugin
}

const escapeCell = (text: string) =>
    text
        .replace(/\s*\n\s*/g, ' ')
        .replace(/[|[\]]/g, match => `\\${match}`)
        .trim()

const nameOf = (author: string) => author.split(/\s*[<(]/)[0]!.trim()

function linkOf(author: string) {
    const links = [...author.matchAll(/\((https?:\/\/[^\s)]+) "([^"]+)"\)/g)]
    const github = links.find(
        ([, url, title]) =>
            title === 'GitHub' && !url!.includes('github.com/sponsors/'),
    )
    const website = links.find(([, , title]) => title === 'Website')
    return (github ?? website)?.[1]
}

export function authorLink(author: string) {
    const name = escapeCell(nameOf(author))
    const link = linkOf(author)
    return link ? `[${name}](${link})` : name
}

function authorsOf(plugin: IndexPlugin) {
    const seen = new Map<string, string>()
    for (const author of [plugin.author, ...(plugin.contributors ?? [])]) {
        if (!author) continue
        const name = nameOf(author).toLowerCase()
        const current = seen.get(name)
        if (!current || (!linkOf(current) && linkOf(author)))
            seen.set(name, author)
    }
    return [...seen.values()].map(authorLink).join(', ')
}

export function renderTable(rows: TableRow[]) {
    if (!rows.length) return '_Nada publicado ainda._'

    return [
        '| Nome | Descrição | Autores | Versão |',
        '| --- | --- | --- | :---: |',
        ...[...rows]
            .sort((a, b) => a.plugin.name.localeCompare(b.plugin.name))
            .map(({ path, plugin }) => {
                const version =
                    plugin.channels.latest ?? plugin.channels.beta ?? ''
                return `| [**${escapeCell(plugin.name)}**](${path}) | ${escapeCell(plugin.description)} | ${authorsOf(plugin)} | ${version ? `\`${version}\`` : ''} |`
            }),
    ].join('\n')
}
