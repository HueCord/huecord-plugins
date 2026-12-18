import { describe, expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { inflateSync } from 'node:zlib'

const root = join(import.meta.dir, '..')
const manifest = JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8'))
const packId = String(manifest.id).replace('huecord.icons.', '')

const discordIcons = new Set(
    readFileSync(join(import.meta.dir, 'discord-icons.txt'), 'utf8')
        .split(/\r?\n/)
        .map(line => line.trim())
        .filter(Boolean),
)

const iconsPath = join(root, 'js', 'icons.json')
const icons: Record<string, string> = existsSync(iconsPath)
    ? JSON.parse(readFileSync(iconsPath, 'utf8'))
    : {}

interface Png {
    width: number
    height: number
    bitDepth: number
    colorType: number
    interlace: number
    pixels: Uint8Array
}

const Signature = [137, 80, 78, 71, 13, 10, 26, 10]

function paeth(a: number, b: number, c: number) {
    const p = a + b - c
    const pa = Math.abs(p - a)
    const pb = Math.abs(p - b)
    const pc = Math.abs(p - c)
    if (pa <= pb && pa <= pc) return a
    return pb <= pc ? b : c
}

function readPng(path: string): Png {
    const data = readFileSync(path)
    expect([...data.subarray(0, 8)]).toEqual(Signature)
    let offset = 8
    const header = { width: 0, height: 0, bitDepth: 0, colorType: 0 }
    let interlace = 0
    const chunks: Buffer[] = []
    while (offset < data.length) {
        const length = data.readUInt32BE(offset)
        const type = data.toString('ascii', offset + 4, offset + 8)
        const body = data.subarray(offset + 8, offset + 8 + length)
        if (type === 'IHDR') {
            header.width = body.readUInt32BE(0)
            header.height = body.readUInt32BE(4)
            header.bitDepth = body[8]!
            header.colorType = body[9]!
            interlace = body[12]!
        } else if (type === 'IDAT') chunks.push(body)
        else if (type === 'IEND') break
        offset += 12 + length
    }
    const raw = inflateSync(Buffer.concat(chunks))
    const bpp = 4
    const stride = header.width * bpp
    const pixels = new Uint8Array(stride * header.height)
    if (header.colorType === 6 && header.bitDepth === 8 && interlace === 0)
        for (let y = 0; y < header.height; y++) {
            const filter = raw[y * (stride + 1)]!
            const line = raw.subarray(
                y * (stride + 1) + 1,
                (y + 1) * (stride + 1),
            )
            for (let x = 0; x < stride; x++) {
                const left = x >= bpp ? pixels[y * stride + x - bpp]! : 0
                const up = y > 0 ? pixels[(y - 1) * stride + x]! : 0
                const upLeft =
                    x >= bpp && y > 0 ? pixels[(y - 1) * stride + x - bpp]! : 0
                const value = line[x]!
                const predictor =
                    filter === 1
                        ? left
                        : filter === 2
                          ? up
                          : filter === 3
                            ? (left + up) >> 1
                            : filter === 4
                              ? paeth(left, up, upLeft)
                              : 0
                pixels[y * stride + x] = (value + predictor) & 0xff
            }
        }
    return { ...header, interlace, pixels }
}

describe(`pacote de ícones ${packId}`, () => {
    test('tem pelo menos 100 ícones', () => {
        expect(Object.keys(icons).length).toBeGreaterThanOrEqual(100)
    })

    test('cada nome existe entre os ícones do Discord', () => {
        const unknown = Object.keys(icons).filter(
            name => !discordIcons.has(name),
        )
        expect(unknown).toEqual([])
    })

    test('cada caminho aponta para assets/icons/<nome>.png', () => {
        for (const [name, path] of Object.entries(icons))
            expect(path).toBe(`assets/icons/${name}.png`)
    })

    test('cada PNG existe, tem 72×72 e é branco com transparência', () => {
        for (const path of Object.values(icons)) {
            const file = join(root, path)
            expect(existsSync(file)).toBe(true)
            const png = readPng(file)
            expect([path, png.width, png.height]).toEqual([path, 72, 72])
            expect([path, png.colorType, png.bitDepth, png.interlace]).toEqual([
                path,
                6,
                8,
                0,
            ])
            let visible = 0
            let colored = 0
            for (let i = 0; i < png.pixels.length; i += 4) {
                if (png.pixels[i + 3] === 0) continue
                visible++
                if (
                    png.pixels[i] !== 255 ||
                    png.pixels[i + 1] !== 255 ||
                    png.pixels[i + 2] !== 255
                )
                    colored++
            }
            expect([path, visible > 0, colored]).toEqual([path, true, 0])
        }
    })

    test('traz a licença da coleção original', () => {
        const license = join(root, 'assets', 'LICENSE')
        expect(existsSync(license)).toBe(true)
        expect(readFileSync(license, 'utf8').trim().length).toBeGreaterThan(0)
    })

    test('registra o pacote no grupo HueCord com todos os ícones', async () => {
        const calls: any[] = []
        const themes = {
            registerGroup: (...args: any[]) => calls.push(['group', ...args]),
            registerIconPack: (...args: any[]) =>
                calls.push(['icons', ...args]),
        }
        ;(globalThis as any).plugin = (definition: any) => definition
        const { default: definition } = await import('../js/index')
        definition.preInit({ themes })
        expect(calls[0]).toEqual([
            'group',
            'huecord',
            { name: 'HueCord', description: expect.any(String) },
        ])
        expect(calls[1]).toEqual([
            'icons',
            'huecord',
            packId,
            {
                name: manifest.name,
                description: expect.any(String),
                icons,
            },
        ])
    })
})
