import { describe, expect, test } from 'bun:test'
import { readFilter } from '../actions'
import {
    AmountOptions,
    formFor,
    guildPlace,
    periodOptions,
    placeOf,
    placeText,
    QuickOptions,
} from '../menu'

const channel = (type: number, change = {}) => ({ id: '5', type, ...change })

describe('placeOf', () => {
    test('reconhece DM, grupo e canal de servidor', () => {
        expect(placeOf(channel(1))?.kind).toBe('dm')
        expect(placeOf(channel(3, { name: 'Turma' }))?.kind).toBe('group')
        expect(placeOf(channel(0, { guild_id: '9', name: 'geral' }))).toEqual({
            kind: 'channel',
            channelId: '5',
            guildId: '9',
            name: 'geral',
        })
    })

    test('ignora fórum, canal desconhecido e a conversa do HueCord', () => {
        expect(placeOf(channel(15))).toBeNull()
        expect(placeOf(undefined)).toBeNull()
        expect(placeOf(channel(1, { id: '10871635972190210' }))).toBeNull()
    })
})

test('placeText diz onde a limpeza vale', () => {
    expect(placeText(placeOf(channel(1))!)).toBe('Nesta conversa')
    expect(placeText(placeOf(channel(0, { name: 'geral' }))!)).toBe('Em #geral')
    expect(placeText(guildPlace('9', 'Casa'))).toBe(
        'Em todos os canais de Casa',
    )
})

describe('opções', () => {
    const now = new Date(2026, 11, 22, 15, 30).getTime()
    const all = [...QuickOptions, ...AmountOptions, ...periodOptions(now)]

    test('todas viram um filtro válido e têm id único', () => {
        for (const option of all)
            expect(typeof readFilter(option.form)).toBe('object')
        expect(new Set(all.map(option => option.id)).size).toBe(all.length)
    })

    test('período conta a partir de agora', () => {
        const [hour] = periodOptions(now)
        expect(readFilter(hour!.form)).toMatchObject({ after: now - 3_600_000 })
    })

    test('só o servidor liga a limpeza do servidor inteiro', () => {
        const [option] = QuickOptions
        expect(formFor(guildPlace('9'), option!).wholeGuild).toBe(true)
        expect(formFor(placeOf(channel(0))!, option!).wholeGuild).toBe(false)
    })
})
