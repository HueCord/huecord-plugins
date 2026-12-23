export interface Game {
    id: string
    name: string
    exe: string
}

const CatalogUrl = 'https://cdn.discordapp.com/detectables/games.json'

export function readCatalog(body: unknown): Game[] {
    if (!Array.isArray(body)) return []
    const games = new Map<string, Game>()
    for (const item of body) {
        const id = String(item?.id ?? '')
        const exe = item?.executables?.find?.(
            (file: any) =>
                file?.os === 'win32' && file?.name && !file.is_launcher,
        )?.name
        if (/^\d+$/.test(id) && item?.name && exe && !games.has(id))
            games.set(id, { id, name: String(item.name), exe: String(exe) })
    }
    return [...games.values()]
}

export function pickGames(
    catalog: Game[],
    used: ReadonlySet<string>,
    count: number,
    reuse: boolean,
): Game[] {
    const fresh = catalog.filter(game => !used.has(game.id)).slice(0, count)
    if (!reuse || fresh.length === count) return fresh
    const known = catalog.filter(game => used.has(game.id))
    const pool = known.length ? known : fresh
    if (!pool.length) return fresh
    return [
        ...fresh,
        ...Array.from(
            { length: count - fresh.length },
            (_, index) => pool[index % pool.length]!,
        ),
    ]
}

export function createCatalog(fetch: typeof globalThis.fetch) {
    let games: Game[] | undefined
    return async () => {
        if (games?.length) return games
        const response = await fetch(CatalogUrl)
        if (response.status !== 200)
            throw new Error(
                `Não consegui baixar a lista de jogos (HTTP ${response.status})`,
            )
        games = readCatalog(await response.json())
        if (!games.length) throw new Error('A lista de jogos veio vazia')
        return games
    }
}
