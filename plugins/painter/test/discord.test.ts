import { expect, test } from 'bun:test'
import { loadWithHost } from '../../action-sheet-patcher/test/host'

const lookups: string[][] = []

const host: Record<string, object> = {}

host['@huecord/modules/finders'] = {
    lookupModule(props: string[]) {
        lookups.push(props)
        return [{ useToken: (color: string) => `#${color}` }, 1]
    },
}
host['@huecord/modules/finders/filters'] = {
    withProps: (...props: string[]) => props,
}

const { discord } = await loadWithHost(
    `${import.meta.dir}/../js/discord.ts`,
    host,
)

test('só procura os módulos do Discord quando alguém usa', () => {
    expect(lookups).toEqual([])
    expect(discord.AppearanceManager[1]).toBe(1)
    expect(lookups).toEqual([['updateTheme']])
    expect(discord.useToken('abc')).toBe('#abc')
})
