import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { unzipSync } from 'fflate'

const dist = process.argv[2]
if (!dist) {
    console.error('usage: check-dex-classes.mjs <dist-dir>')
    process.exit(2)
}

let checked = 0
const missing = []

for (const name of readdirSync(dist).filter(file => file.endsWith('.zip')).sort()) {
    const zip = unzipSync(readFileSync(join(dist, name)))
    const manifest = JSON.parse(new TextDecoder().decode(zip['manifest.json']))
    const android = manifest.dist?.android
    if (!android) continue

    checked++
    const jar = zip[android.path]
    if (!jar) {
        missing.push(`${name}: ${android.path} not in archive`)
        continue
    }

    const descriptor = Buffer.from(`L${android.class.replaceAll('.', '/')};`)
    const dexes = Object.entries(unzipSync(jar)).filter(([entry]) => /^classes\d*\.dex$/.test(entry))
    if (!dexes.some(([, dex]) => Buffer.from(dex).includes(descriptor))) {
        missing.push(`${name}: ${android.class} not in ${android.path}`)
    }
}

for (const line of missing) console.error(line)
console.log(`${checked} checked, ${missing.length} missing`)
process.exit(missing.length ? 1 : 0)
