import { describe, expect, test } from 'bun:test'
import { authorLink, renderTable } from './readme-table'

describe('authorLink', () => {
    test('usa o link do GitHub e ignora ID e doação', () =>
        expect(
            authorLink(
                'Palm <629368283354628116> (https://github.com/sponsors/PalmDevs "Donations") (https://palmdevs.me "Website") (https://github.com/PalmDevs "GitHub")',
            ),
        ).toBe('[Palm](https://github.com/PalmDevs)'))

    test('sem GitHub usa o site', () =>
        expect(authorLink('Site <1> (https://site.dev "Website")')).toBe(
            '[Site](https://site.dev)',
        ))

    test('só o nome quando não tem link', () => {
        expect(authorLink('Benjii <463702169443368970>')).toBe('Benjii')
        expect(authorLink('HueCord')).toBe('HueCord')
        expect(authorLink('kemo (https://github.com/kem0x "GitHub")')).toBe(
            '[kemo](https://github.com/kem0x)',
        )
    })

    test('escapa caracteres que quebram a tabela', () =>
        expect(authorLink('a|b [x]')).toBe('a\\|b \\[x\\]'))
})

describe('renderTable', () => {
    const row = (name: string, extra = {}) => ({
        path: `plugins/${name}`,
        plugin: {
            name,
            description: `Faz ${name}.\nCom quebra | e barra`,
            author: 'HueCord',
            channels: { latest: '1.0.0' },
            ...extra,
        },
    })

    test('cabeçalho em português, ordem por nome e autores sem repetir', () =>
        expect(
            renderTable([
                row('Zeta'),
                row('Alfa', {
                    author: 'cocobo1 <1> (https://github.com/C0C0B01 "GitHub")',
                    contributors: [
                        'cocobo1 <1> (https://cocobo1.dev "Website")',
                        'kemo',
                    ],
                    channels: { beta: '2.0.0-beta' },
                }),
            ]),
        ).toBe(
            [
                '| Nome | Descrição | Autores | Versão |',
                '| --- | --- | --- | :---: |',
                '| [**Alfa**](plugins/Alfa) | Faz Alfa. Com quebra \\| e barra | [cocobo1](https://github.com/C0C0B01), kemo | `2.0.0-beta` |',
                '| [**Zeta**](plugins/Zeta) | Faz Zeta. Com quebra \\| e barra | HueCord | `1.0.0` |',
            ].join('\n'),
        ))

    test('vazio avisa que não tem nada', () =>
        expect(renderTable([])).toBe('_Nada publicado ainda._'))
})
