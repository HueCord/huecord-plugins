import { describe, expect, test } from 'bun:test'
import { visibilityProblems } from '../visibility'

const base = {
    enabled: true,
    type: 0 as const,
    appId: '',
    showCurrentGame: true,
    status: 'online',
}

describe('visibilityProblems', () => {
    test('tudo certo não tem problema', () =>
        expect(visibilityProblems(base)).toEqual([]))

    test('desligado não avisa nada', () =>
        expect(
            visibilityProblems({
                ...base,
                enabled: false,
                showCurrentGame: false,
            }),
        ).toEqual([]))

    test('compartilhar atividade desligado esconde dos outros', () =>
        expect(visibilityProblems({ ...base, showCurrentGame: false })).toEqual(
            ['share'],
        ))

    test('invisível esconde dos outros', () =>
        expect(visibilityProblems({ ...base, status: 'invisible' })).toEqual([
            'invisible',
        ]))

    test('ouvindo sem Application ID o Discord não envia', () => {
        expect(visibilityProblems({ ...base, type: 2 })).toEqual(['listening'])
        expect(
            visibilityProblems({
                ...base,
                type: 2,
                appId: '1234567890123456789',
            }),
        ).toEqual([])
    })

    test('assistindo e competindo sem ID não dependem da opção de compartilhar', () => {
        expect(
            visibilityProblems({ ...base, type: 3, showCurrentGame: false }),
        ).toEqual([])
        expect(
            visibilityProblems({ ...base, type: 5, showCurrentGame: false }),
        ).toEqual([])
    })

    test('com Application ID a opção de compartilhar vale para qualquer tipo', () =>
        expect(
            visibilityProblems({
                ...base,
                type: 3,
                appId: '1234567890123456789',
                showCurrentGame: false,
            }),
        ).toEqual(['share']))
})
