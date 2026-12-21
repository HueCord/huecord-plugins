import { describe, expect, test } from 'bun:test'
import { mentionColorOf, nameColorOf, parseHexColor } from '../colors'

describe('parseHexColor', () => {
    test('lê cor com #', () => expect(parseHexColor('#ff8800')).toBe(0xff8800))

    test('lê cor sem #', () => expect(parseHexColor('00ff00')).toBe(0x00ff00))

    test('preto conta como sem cor', () =>
        expect(parseHexColor('#000000')).toBeUndefined())

    test('ignora valores inválidos', () => {
        expect(parseHexColor('#xyz')).toBeUndefined()
        expect(parseHexColor('')).toBeUndefined()
        expect(parseHexColor(null)).toBeUndefined()
        expect(parseHexColor(undefined)).toBeUndefined()
        expect(parseHexColor('#ff88001')).toBeUndefined()
    })
})

describe('nameColorOf', () => {
    test('usa a cor do cargo do membro', () =>
        expect(nameColorOf({ colorString: '#abcdef' })).toBe('#abcdef'))

    test('usa a cor primária quando não há cor simples', () =>
        expect(nameColorOf({ colorStrings: { primaryColor: '#123456' } })).toBe(
            '#123456',
        ))

    test('membro sem cor não tem cor', () => {
        expect(nameColorOf({})).toBeUndefined()
        expect(nameColorOf({ colorString: '#000000' })).toBeUndefined()
        expect(nameColorOf(undefined)).toBeUndefined()
    })
})

describe('mentionColorOf', () => {
    test('cor simples', () =>
        expect(mentionColorOf({ colorString: '#ff0000' })).toEqual({
            roleColor: 0xff0000,
        }))

    test('gradiente quando o cargo tem segunda cor', () =>
        expect(
            mentionColorOf({
                colorString: '#ff0000',
                colorStrings: {
                    primaryColor: '#ff0000',
                    secondaryColor: '#0000ff',
                    tertiaryColor: '#00ff00',
                },
            }),
        ).toEqual({
            roleColor: 0xff0000,
            roleColors: {
                primaryColor: 0xff0000,
                secondaryColor: 0x0000ff,
                tertiaryColor: 0x00ff00,
            },
        }))

    test('sem segunda cor não cria gradiente', () =>
        expect(
            mentionColorOf({
                colorString: '#ff0000',
                colorStrings: { primaryColor: '#ff0000', secondaryColor: null },
            }),
        ).toEqual({ roleColor: 0xff0000 }))

    test('membro sem cor não tem cor', () =>
        expect(mentionColorOf({})).toBeUndefined())
})
