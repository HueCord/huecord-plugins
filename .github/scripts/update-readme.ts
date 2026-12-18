import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { renderTable } from './readme-table'
import type { IndexPlugin, TableRow } from './readme-table'

const { values } = parseArgs({
    options: {
        index: { type: 'string' },
        readme: { type: 'string', default: 'README.md' },
        'plugins-dir': { type: 'string', multiple: true, default: ['plugins'] },
    },
})
if (!values.index) throw new Error('Pass --index <index.json>')

const { plugins } = JSON.parse(readFileSync(values.index, 'utf8')) as {
    plugins: Record<string, IndexPlugin>
}

function table(pluginsDir: string): string {
    const rows: TableRow[] = readdirSync(pluginsDir)
        .filter(name => existsSync(`${pluginsDir}/${name}/manifest.json`))
        .flatMap(name => {
            const { id } = JSON.parse(
                readFileSync(`${pluginsDir}/${name}/manifest.json`, 'utf8'),
            ) as { id: string }
            const plugin = plugins[id]
            return plugin ? [{ path: `${pluginsDir}/${name}`, plugin }] : []
        })
    return renderTable(rows)
}

let readme = readFileSync(values.readme, 'utf8')

for (const pluginsDir of values['plugins-dir']) {
    const marker = pluginsDir.toUpperCase().replace(/[^A-Z0-9]+/g, '_')
    const begin = `<!-- ${marker}_TABLE_BEGIN -->`
    const end = `<!-- ${marker}_TABLE_END -->`

    const start = readme.indexOf(begin)
    const stop = readme.indexOf(end, start)
    if (start === -1 || stop === -1)
        throw new Error(`${values.readme}: missing ${begin} and ${end} markers`)

    readme = `${readme.slice(0, start + begin.length)}\n\n${table(pluginsDir)}\n\n${readme.slice(stop)}`
}

writeFileSync(values.readme, readme)
console.log(`✓ Updated ${values.readme}`)
