import { describe, expect, test } from 'bun:test'
import {
    boostLabel,
    buildSections,
    channelSummary,
    countChannels,
    displayUser,
    featureLabel,
    featureList,
    formatAge,
    formatCount,
    formatDate,
    guildImages,
    imageUrl,
    snowflakeToTime,
    verificationLabel,
} from '../info'
import type { GuildSnapshot } from '../info'

const Day = 24 * 60 * 60 * 1000

describe('snowflakeToTime', () => {
    test('converte o ID do Discord em data', () =>
        expect(snowflakeToTime('175928847299117063')).toBe(1462015105796))

    test('ID inválido devolve undefined', () => {
        expect(snowflakeToTime('abc')).toBeUndefined()
        expect(snowflakeToTime('')).toBeUndefined()
    })
})

describe('formatDate', () => {
    test('usa dia/mês/ano e hora local', () =>
        expect(formatDate(new Date(2021, 0, 5, 9, 7).getTime())).toBe(
            '05/01/2021 às 09:07',
        ))
})

describe('formatAge', () => {
    const now = new Date(2024, 5, 10).getTime()

    test('anos', () =>
        expect(formatAge(new Date(2021, 5, 1).getTime(), now)).toBe(
            'há 3 anos',
        ))

    test('um ano', () =>
        expect(formatAge(new Date(2023, 5, 1).getTime(), now)).toBe('há 1 ano'))

    test('meses', () =>
        expect(formatAge(new Date(2024, 1, 1).getTime(), now)).toBe(
            'há 4 meses',
        ))

    test('um mês', () =>
        expect(formatAge(new Date(2024, 4, 5).getTime(), now)).toBe('há 1 mês'))

    test('dias', () => expect(formatAge(now - 3 * Day, now)).toBe('há 3 dias'))

    test('um dia', () => expect(formatAge(now - Day, now)).toBe('há 1 dia'))

    test('hoje', () => expect(formatAge(now - 1000, now)).toBe('hoje'))
})

describe('formatCount', () => {
    test('separa milhares com ponto', () => {
        expect(formatCount(0)).toBe('0')
        expect(formatCount(999)).toBe('999')
        expect(formatCount(1234)).toBe('1.234')
        expect(formatCount(1234567)).toBe('1.234.567')
    })
})

describe('verificationLabel', () => {
    test('níveis conhecidos', () => {
        expect(verificationLabel(0)).toBe('Nenhum')
        expect(verificationLabel(1)).toBe('Baixo: e-mail verificado')
        expect(verificationLabel(4)).toBe('Muito alto: telefone verificado')
    })

    test('nível desconhecido', () =>
        expect(verificationLabel(9)).toBe('Desconhecido (9)'))
})

describe('boostLabel', () => {
    test('sem nível', () => expect(boostLabel(0)).toBe('Sem nível'))
    test('com nível', () => expect(boostLabel(2)).toBe('Nível 2'))
})

describe('featureLabel', () => {
    test('recurso conhecido', () =>
        expect(featureLabel('COMMUNITY')).toBe('Comunidade'))

    test('recurso desconhecido vira texto legível', () =>
        expect(featureLabel('SOME_NEW_THING')).toBe('Some new thing'))
})

describe('featureList', () => {
    test('ordena e remove repetidos', () =>
        expect(featureList(['VANITY_URL', 'COMMUNITY', 'COMMUNITY'])).toEqual([
            'Comunidade',
            'URL personalizada',
        ]))
})

describe('countChannels', () => {
    test('separa texto, voz e categorias', () =>
        expect(countChannels([0, 0, 5, 15, 2, 13, 4, 4, 11, 99])).toEqual({
            text: 4,
            voice: 2,
            category: 2,
            total: 6,
        }))
})

describe('channelSummary', () => {
    test('resumo completo', () =>
        expect(
            channelSummary({ text: 4, voice: 1, category: 2, total: 5 }),
        ).toBe('5 canais: 4 de texto, 1 de voz, 2 categorias'))

    test('um canal', () =>
        expect(
            channelSummary({ text: 1, voice: 0, category: 0, total: 1 }),
        ).toBe('1 canal: 1 de texto'))

    test('sem canais', () =>
        expect(
            channelSummary({ text: 0, voice: 0, category: 0, total: 0 }),
        ).toBe('Nenhum canal visível'))
})

describe('displayUser', () => {
    test('nome de exibição e usuário', () =>
        expect(displayUser({ username: 'ana', global_name: 'Ana' })).toBe(
            'Ana (@ana)',
        ))

    test('só usuário', () =>
        expect(displayUser({ username: 'ana' })).toBe('@ana'))

    test('usuário antigo com discriminador', () =>
        expect(displayUser({ username: 'ana', discriminator: '1234' })).toBe(
            'ana#1234',
        ))
})

describe('imageUrl', () => {
    test('ícone estático', () =>
        expect(imageUrl('icons', '1', 'abc', 256)).toBe(
            'https://cdn.discordapp.com/icons/1/abc.png?size=256',
        ))

    test('ícone animado continua em png', () =>
        expect(imageUrl('icons', '1', 'a_abc', 128)).toBe(
            'https://cdn.discordapp.com/icons/1/a_abc.png?size=128',
        ))

    test('sem hash', () =>
        expect(imageUrl('banners', '1', null, 512)).toBeUndefined())
})

const guild: GuildSnapshot = {
    id: '175928847299117063',
    name: 'Servidor',
    icon: 'abc',
    banner: 'ban',
    splash: null,
    description: 'Um servidor legal',
    ownerId: '42',
    ownerName: 'Ana (@ana)',
    premiumTier: 2,
    premiumSubscriberCount: 14,
    verificationLevel: 2,
    features: ['COMMUNITY', 'VANITY_URL'],
    vanityURLCode: 'legal',
    memberCount: 1500,
    channelTypes: [0, 2, 4],
    roleCount: 12,
    joinedAt: new Date(2020, 0, 1, 10, 0).getTime(),
}

describe('guildImages', () => {
    test('lista banner e fundo de convite existentes', () =>
        expect(guildImages(guild)).toEqual([
            {
                label: 'Banner',
                url: 'https://cdn.discordapp.com/banners/175928847299117063/ban.png?size=1024',
            },
        ]))
})

describe('buildSections', () => {
    const now = new Date(2024, 5, 10).getTime()
    const sections = buildSections(guild, now)
    const find = (title: string) =>
        sections.find(section => section.title === title)

    test('seção geral com ID copiável', () => {
        const general = find('Geral')
        expect(general?.rows[0]).toEqual({
            label: 'ID',
            value: '175928847299117063',
            copy: '175928847299117063',
        })
        expect(general?.rows.map(row => row.label)).toEqual([
            'ID',
            'Dono',
            'Criado em',
            'Você entrou em',
            'Membros',
            'Canais',
            'Cargos',
            'Descrição',
        ])
    })

    test('dono copia o ID', () =>
        expect(find('Geral')?.rows[1]).toEqual({
            label: 'Dono',
            value: 'Ana (@ana)',
            copy: '42',
        }))

    test('impulsos', () =>
        expect(find('Impulsos')?.rows).toEqual([
            { label: 'Nível', value: 'Nível 2' },
            { label: 'Impulsos', value: '14' },
        ]))

    test('URL personalizada copiável', () =>
        expect(find('Convite')?.rows).toEqual([
            {
                label: 'URL personalizada',
                value: 'discord.gg/legal',
                copy: 'https://discord.gg/legal',
            },
        ]))

    test('recursos', () =>
        expect(find('Recursos (2)')?.rows).toEqual([
            { label: 'Comunidade • URL personalizada' },
        ]))

    test('servidor mínimo não quebra', () => {
        const minimal = buildSections(
            { id: 'x', name: 'Mínimo', features: [], channelTypes: [] },
            now,
        )
        expect(minimal.map(section => section.title)).toEqual([
            'Geral',
            'Impulsos',
            'Segurança',
        ])
        expect(minimal[0]?.rows.map(row => row.value)).toEqual([
            'x',
            'Desconhecido',
            'Nenhum canal visível',
        ])
    })
})
