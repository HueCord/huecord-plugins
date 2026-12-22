import { describe, expect, test } from 'bun:test'
import { cleanText } from '../clean'

describe('cleanText', () => {
    test('tira todos os rastreadores seguidos e mantém o resto do link', () => {
        expect(
            cleanText(
                'https://a.com/p?utm_source=fb&utm_medium=x&id=7&fbclid=1#fim',
            ),
        ).toBe('https://a.com/p?id=7#fim')
        expect(cleanText('https://a.com/p?gclid=1')).toBe('https://a.com/p')
    })

    test('não apaga o texto depois do link', () =>
        expect(
            cleanText(
                'Olha: https://a.com/p?utm_source=fb está em promoção\ne https://b.com/x?ref=1 também',
            ),
        ).toBe(
            'Olha: https://a.com/p está em promoção\ne https://b.com/x também',
        ))

    test('não mexe em texto que não é rastreador', () => {
        for (const text of [
            'você viu https://a.com ?',
            'if (a && b) fetch("http://x")',
            'https://a.com/busca?q=a&&b=',
            '<https://a.com/x?v=1>',
            'sem link?utm_source=1',
        ])
            expect(cleanText(text)).toBe(text)
    })

    test('mantém os sinais em volta do link', () => {
        expect(cleanText('[oi](https://a.com/x?utm_source=1)')).toBe(
            '[oi](https://a.com/x)',
        )
        expect(cleanText('Veja https://a.com/x?ref=1.')).toBe(
            'Veja https://a.com/x.',
        )
    })

    test('para no fim do link entre sinais', () =>
        expect(cleanText('<https://a.com/x?utm_source=1> oi')).toBe(
            '<https://a.com/x> oi',
        ))
})
