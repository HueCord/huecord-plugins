import { describe, expect, test } from 'bun:test'
import { parseImageLink } from '../links'

const url = (value: string) => {
    const link = parseImageLink(value)
    return 'url' in link ? link.url : link
}

describe('parseImageLink', () => {
    test('vazio, texto solto e imagem colada como dados', () => {
        expect(parseImageLink('  ')).toEqual({ kind: 'empty' })
        expect(parseImageLink(undefined)).toEqual({ kind: 'empty' })
        expect(parseImageLink('logo')).toEqual({ kind: 'invalid' })
        expect(parseImageLink('javascript:alert(1)')).toEqual({
            kind: 'invalid',
        })
        expect(parseImageLink('data:image/png;base64,AAAA')).toEqual({
            kind: 'data',
        })
    })

    test('link direto fica como imagem', () => {
        expect(parseImageLink('https://i.imgur.com/a.png')).toEqual({
            kind: 'image',
            url: 'https://i.imgur.com/a.png',
        })
        expect(parseImageLink('https://i.ibb.co/abc/foto.jpg')).toEqual({
            kind: 'image',
            url: 'https://i.ibb.co/abc/foto.jpg',
        })
    })

    test('acha o link no meio do texto e completa o https', () => {
        expect(url('olha <https://a.com/x.png> aqui')).toBe(
            'https://a.com/x.png',
        )
        expect(url('![foto](https://a.com/x.png)')).toBe('https://a.com/x.png')
        expect(url('i.imgur.com/a.png')).toBe('https://i.imgur.com/a.png')
    })

    test('tira rastreamento e mantém o resto', () => {
        expect(
            url(
                'https://a.com/x.png?utm_source=google&w=300&fbclid=abc&gclid=1#topo',
            ),
        ).toBe('https://a.com/x.png?w=300')
        expect(url('https://a.com/x.png?utm_source=google')).toBe(
            'https://a.com/x.png',
        )
    })

    test('tira a imagem de dentro dos links do Google', () => {
        const image = 'https://site.com/fotos/gato.jpg?w=300'
        const encoded = encodeURIComponent(image)
        const noise = `&tbnid=${'x'.repeat(300)}&vet=${'y'.repeat(300)}`
        expect(
            url(
                `https://www.google.com/imgres?imgurl=${encoded}&imgrefurl=https%3A%2F%2Fsite.com${noise}`,
            ),
        ).toBe(image)
        expect(
            url(
                `https://www.google.com.br/url?sa=i&url=${encoded}&psig=${noise}`,
            ),
        ).toBe(image)
        expect(url(`https://www.google.com/url?q=${encoded}&sa=D`)).toBe(image)
    })

    test('miniatura do Google já é imagem', () => {
        const thumb =
            'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQ&s'
        expect(parseImageLink(thumb)).toEqual({ kind: 'image', url: thumb })
    })

    test('página vira imagem direta quando dá, ou fica como página', () => {
        expect(url('https://imgur.com/AbC12de')).toBe(
            'https://i.imgur.com/AbC12de.png',
        )
        expect(url('https://i.imgur.com/AbC12de.gifv')).toBe(
            'https://i.imgur.com/AbC12de.gif',
        )
        expect(parseImageLink('https://imgur.com/a/AbC12de').kind).toBe('page')
        expect(parseImageLink('https://ibb.co/AbC12de').kind).toBe('page')
        expect(url('https://github.com/o/r/blob/main/a.png')).toBe(
            'https://github.com/o/r/raw/main/a.png',
        )
        expect(url('https://drive.google.com/file/d/1AbC_d/view?usp=x')).toBe(
            'https://lh3.googleusercontent.com/d/1AbC_d',
        )
        expect(
            parseImageLink('https://pt.wikipedia.org/wiki/Ficheiro:Gato.jpg')
                .kind,
        ).toBe('page')
    })

    test('imagem enviada no chat vira anexo, sem a assinatura velha', () => {
        for (const host of ['cdn.discordapp.com', 'media.discordapp.net'])
            expect(
                parseImageLink(
                    `https://${host}/attachments/1/2/a.png?ex=1&is=2&hm=3&width=50`,
                ),
            ).toEqual({
                kind: 'attachment',
                url: 'https://cdn.discordapp.com/attachments/1/2/a.png',
            })
    })

    test('outras imagens do Discord e chaves mp: vão direto', () => {
        const key = (value: string) => {
            const link = parseImageLink(value)
            return link.kind === 'key' ? link.key : link
        }
        expect(
            key('https://cdn.discordapp.com/avatars/1/abc.png?size=512'),
        ).toBe('mp:avatars/1/abc.png?size=512')
        expect(key('https://media.discordapp.net/icons/2/def.png')).toBe(
            'mp:icons/2/def.png',
        )
        expect(
            key('https://images-ext-1.discordapp.net/external/h/https/a.com/x'),
        ).toBe('mp:external/h/https/a.com/x')
        expect(key('mp:external/abc')).toBe('mp:external/abc')
    })

    test('imagem com link longo perde os parâmetros', () => {
        expect(url(`https://a.com/x.png?token=${'t'.repeat(400)}`)).toBe(
            'https://a.com/x.png',
        )
        expect(
            parseImageLink(`https://a.com/${'x'.repeat(300)}.png`).kind,
        ).toBe('page')
    })

    test('percentual quebrado não derruba', () =>
        expect(url('https://a.com/%zz.png?utm_a=%zz')).toBe(
            'https://a.com/%zz.png',
        ))
})
