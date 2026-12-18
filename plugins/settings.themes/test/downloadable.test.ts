import { describe, expect, test } from 'bun:test'
import {
    downloadAndSelect,
    downloadSupported,
    formatSize,
    matchOf,
} from '../js/utils/downloadable'

const info = (id: string) => ({
    id,
    name: id,
    description: '',
    author: 'HueCord',
    dependencies: {},
})

describe('matchOf', () => {
    test('emojis e ícones filtram pelo prefixo do id', () => {
        expect(matchOf('emojiPacks')!(info('huecord.emojis.twemoji'))).toBe(
            true,
        )
        expect(matchOf('emojiPacks')!(info('huecord.icons.lucide'))).toBe(false)
        expect(matchOf('iconPacks')!(info('huecord.icons.lucide'))).toBe(true)
    })

    test('cores e fontes não têm o que baixar', () => {
        expect(matchOf('themes')).toBeUndefined()
        expect(matchOf('fontPacks')).toBeUndefined()
    })
})

describe('downloadSupported', () => {
    test('mod antigo sem as funções novas não mostra a seção', () => {
        expect(downloadSupported(undefined)).toBe(false)
        expect(downloadSupported({})).toBe(false)
        expect(
            downloadSupported({
                listAvailable: async () => [],
                installAndStart: async () => {},
            }),
        ).toBe(true)
    })
})

describe('formatSize', () => {
    test('mostra em MB com vírgula', () => {
        expect(formatSize(5_242_880)).toBe('5,0 MB')
        expect(formatSize(300_000)).toBe('0,3 MB')
        expect(formatSize(undefined)).toBeUndefined()
    })
})

describe('downloadAndSelect', () => {
    test('baixa e seleciona o primeiro pacote do plugin novo', async () => {
        const selected: string[][] = []
        const result = await downloadAndSelect('huecord.emojis.noto', {
            installAndStart: async () => {},
            packsOf: plugin =>
                plugin === 'huecord.emojis.noto'
                    ? [{ group: 'huecord', id: 'noto' }]
                    : [],
            select: async (plugin, group, id) => {
                selected.push([plugin, group, id])
            },
        })
        expect(result).toEqual({ ok: true })
        expect(selected).toEqual([['huecord.emojis.noto', 'huecord', 'noto']])
    })

    test('erro de rede vira mensagem e não lança', async () => {
        const result = await downloadAndSelect('huecord.emojis.noto', {
            installAndStart: async () => {
                throw new Error('sem rede')
            },
            packsOf: () => [],
            select: async () => {},
        })
        expect(result).toEqual({
            ok: false,
            message: 'Não foi possível baixar: sem rede',
        })
    })

    test('instalado mas sem pacote registrado ainda conta como sucesso', async () => {
        const result = await downloadAndSelect('x', {
            installAndStart: async () => {},
            packsOf: () => [],
            select: async () => {
                throw new Error('não deveria selecionar')
            },
        })
        expect(result).toEqual({ ok: true })
    })
})
