import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const RESERVED = new Set(['huecord.api', 'discord'])
const REQUIRED = ['huecord.api.themes', 'huecord.settings.themes']

const [path, mod] = process.argv.slice(2)
if (!path) {
  console.error('usage: check-index-deps.mjs <index.json> [<huecord-dir>]')
  process.exit(2)
}

const builtin = new Set(RESERVED)
if (mod) {
  const root = join(mod, 'bundle/src/plugins')
  for (const file of readdirSync(root, { recursive: true })) {
    if (!file.endsWith('manifest.json')) continue
    const manifest = JSON.parse(readFileSync(join(root, file), 'utf8'))
    if (!manifest.defaultSource) builtin.add(manifest.id)
  }
}

const { plugins } = JSON.parse(readFileSync(path, 'utf8'))
const problems = []

for (const id of REQUIRED) {
  if (!plugins[id])
    problems.push(`${id} is required by the HueCord mod but missing`)
}

for (const [id, plugin] of Object.entries(plugins)) {
  for (const [version, release] of Object.entries(plugin.versions)) {
    for (const dependency of Object.keys(release.dependencies ?? {})) {
      if (!builtin.has(dependency) && !plugins[dependency]) {
        problems.push(`${id}@${version} depends on missing ${dependency}`)
      }
    }
  }
}

for (const problem of problems) console.error(problem)
console.log(
  `${Object.keys(plugins).length} plugins, ${problems.length} problems`,
)
process.exit(problems.length ? 1 : 0)
