import { describe, expect, test } from 'bun:test'
import { closeSync, existsSync, openSync, readdirSync, readSync } from 'fs'
import { fileURLToPath } from 'url'

const dir = fileURLToPath(new URL('../assets/emoji/', import.meta.url))
const files = existsSync(dir) ? readdirSync(dir) : []

function sizeOf(name: string) {
    const header = Buffer.alloc(24)
    const fd = openSync(dir + name, 'r')
    try {
        readSync(fd, header, 0, 24, 0)
    } finally {
        closeSync(fd)
    }
    return {
        signature: header.subarray(0, 8).toString('hex'),
        chunk: header.subarray(12, 16).toString('ascii'),
        width: header.readUInt32BE(16),
        height: header.readUInt32BE(20),
    }
}

describe('pacote de emojis', () => {
    test.each([
        'emoji-1f600.png',
        'emoji-2764.png',
        'emoji-1f1e7-1f1f7.png',
        'emoji-1f469-200d-1f4bb.png',
    ])('tem %s', name => {
        expect(files).toContain(name)
    })

    test('nenhum arquivo tem fe0f no nome', () => {
        expect(files.filter(name => name.includes('fe0f'))).toEqual([])
    })

    test('todo nome segue emoji-<codepoints>.png', () => {
        expect(
            files.filter(
                name => !/^emoji-[0-9a-f]+(-[0-9a-f]+)*\.png$/.test(name),
            ),
        ).toEqual([])
    })

    test('tem pelo menos 3000 emojis', () => {
        expect(files.length).toBeGreaterThanOrEqual(3000)
    })

    test('todo PNG tem 72x72', () => {
        const wrong = files.filter(name => {
            const size = sizeOf(name)
            return (
                size.signature !== '89504e470d0a1a0a' ||
                size.chunk !== 'IHDR' ||
                size.width !== 72 ||
                size.height !== 72
            )
        })
        expect(wrong).toEqual([])
    })
})
