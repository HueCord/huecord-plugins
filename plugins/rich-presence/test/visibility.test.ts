import { describe, expect, test } from 'bun:test'
import { visibilityProblems } from '../visibility'

const base = {
    enabled: true,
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
})
