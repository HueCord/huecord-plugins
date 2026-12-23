import { describe, expect, test } from 'bun:test'
import {
    emptyFilter,
    filterSummary,
    matchesFilter,
    parseDate,
    parseKinds,
    searchQuery,
    snowflakeAt,
    snowflakeMs,
} from '../filters'

const at = (y: number, m: number, d: number, h = 12) =>
    new Date(y, m - 1, d, h).getTime()

describe('parseDate', () => {
    test('aceita dd/mm/aaaa e dd/mm/aa', () => {
        expect(parseDate('05/03/2025')).toBe(new Date(2025, 2, 5).getTime())
        expect(parseDate('5-3-25')).toBe(new Date(2025, 2, 5).getTime())
    })

    test('fim do dia quando pedido', () =>
        expect(parseDate('05/03/2025', true)).toBe(
            new Date(2025, 2, 5, 23, 59, 59, 999).getTime(),
        ))

    test('recusa datas que não existem', () => {
        expect(parseDate('31/02/2025')).toBeNaN()
        expect(parseDate('ontem')).toBeNaN()
    })
})

describe('parseKinds', () => {
    test('entende nomes em português, com ou sem acento', () =>
        expect(parseKinds('Vídeo, imagem link figurinha')).toEqual({
            kinds: ['video', 'image', 'link', 'sticker'],
            invalid: [],
        }))

    test('aponta o que não entendeu', () =>
        expect(parseKinds('anexo, gato')).toEqual({
            kinds: ['file'],
            invalid: ['gato'],
        }))
})

describe('snowflakes', () => {
    test('ida e volta mantém o horário', () => {
        const ms = at(2025, 6, 1)
        expect(snowflakeMs(snowflakeAt(ms))).toBe(ms)
    })
})

describe('matchesFilter', () => {
    const message = (ms: number, extra: Record<string, unknown> = {}) => ({
        id: snowflakeAt(ms),
        content: 'Olá, Mundo! https://exemplo.com',
        ...extra,
    })

    test('sem filtro, tudo passa', () =>
        expect(matchesFilter(message(at(2025, 1, 1)), emptyFilter())).toBe(
            true,
        ))

    test('datas, texto sem acento e fixadas', () => {
        const f = {
            ...emptyFilter(),
            after: at(2025, 1, 1, 0),
            before: at(2025, 1, 31, 23),
            content: 'ola mundo',
            keepPinned: true,
        }
        expect(
            matchesFilter(
                message(at(2025, 1, 10), { content: 'olá mundo' }),
                f,
            ),
        ).toBe(true)
        expect(matchesFilter(message(at(2024, 12, 31)), f)).toBe(false)
        expect(
            matchesFilter(
                message(at(2025, 1, 10), {
                    content: 'olá mundo',
                    pinned: true,
                }),
                f,
            ),
        ).toBe(false)
        expect(
            matchesFilter(message(at(2025, 1, 10), { content: 'tchau' }), f),
        ).toBe(false)
    })

    test('tipos de conteúdo', () => {
        const withImage = message(at(2025, 1, 1), {
            content: '',
            attachments: [{ content_type: 'image/png' }],
        })
        expect(
            matchesFilter(withImage, { ...emptyFilter(), has: ['image'] }),
        ).toBe(true)
        expect(
            matchesFilter(withImage, {
                ...emptyFilter(),
                has: ['video', 'link'],
            }),
        ).toBe(false)
        expect(
            matchesFilter(message(at(2025, 1, 1)), {
                ...emptyFilter(),
                has: ['link'],
            }),
        ).toBe(true)
    })
})

describe('searchQuery', () => {
    test('monta a pesquisa com autor, datas, texto e cursor', () => {
        const f = {
            ...emptyFilter(),
            after: at(2025, 1, 1, 0),
            content: 'oi',
            has: ['link' as const],
            keepPinned: true,
        }
        const query = searchQuery(
            '42',
            { channelId: 'c', guildId: 'g' },
            f,
            '1000',
        )
        expect(query).toEqual({
            author_id: '42',
            include_nsfw: 'true',
            channel_id: 'c',
            min_id: (BigInt(snowflakeAt(f.after)) - 1n).toString(),
            max_id: '1000',
            content: 'oi',
            pinned: 'false',
            has: 'link',
            offset: '0',
        })
    })

    test('servidor inteiro não filtra canal', () =>
        expect(
            searchQuery(
                '42',
                { channelId: null, guildId: 'g' },
                emptyFilter(),
                null,
            ),
        ).toEqual({
            author_id: '42',
            include_nsfw: 'true',
            offset: '0',
        }))
})

describe('filterSummary', () => {
    test('mostra a hora quando o período começa no meio do dia', () =>
        expect(
            filterSummary({
                ...emptyFilter(),
                after: new Date(2026, 11, 22, 9, 5).getTime(),
            }),
        ).toBe('desde 22/12/2026 às 09:05'))

    test('descreve o filtro em português', () => {
        expect(filterSummary(emptyFilter())).toBe('todas as suas mensagens')
        expect(
            filterSummary({
                ...emptyFilter(),
                after: new Date(2025, 0, 1).getTime(),
                content: 'oi',
                has: ['image', 'video'],
                keepPinned: true,
                limit: 50,
            }),
        ).toBe(
            'as 50 mais recentes · desde 01/01/2025 · contendo "oi" · com imagem ou com vídeo · mantendo as fixadas',
        )
    })
})

describe('ajustes', () => {
    test('uma mensagem só fica no singular', () =>
        expect(filterSummary({ ...emptyFilter(), limit: 1 })).toBe(
            'a mais recente',
        ))

    test('data antes de 2015 não manda min_id inválido', () =>
        expect(
            searchQuery(
                '42',
                { channelId: 'c', guildId: null },
                { ...emptyFilter(), after: new Date(2010, 0, 1).getTime() },
                null,
            ).min_id,
        ).toBeUndefined())
})
