import { describe, expect, test } from 'bun:test'
import {
    DefaultSettings,
    shouldSkipFileWarning,
    shouldSkipLinkAlert,
} from '../decisions'

describe('shouldSkipLinkAlert', () => {
    test('padrão abre links da web direto', () =>
        expect(shouldSkipLinkAlert(DefaultSettings, false)).toBe(true))

    test('padrão ainda pergunta antes de abrir outros apps', () =>
        expect(shouldSkipLinkAlert(DefaultSettings, true)).toBe(false))

    test('sem saber o tipo trata como link da web', () =>
        expect(shouldSkipLinkAlert(DefaultSettings, undefined)).toBe(true))

    test('links desligado sempre pergunta', () => {
        const settings = { ...DefaultSettings, links: false, appLinks: true }
        expect(shouldSkipLinkAlert(settings, false)).toBe(false)
        expect(shouldSkipLinkAlert(settings, true)).toBe(false)
    })

    test('links de apps ligado abre direto', () =>
        expect(
            shouldSkipLinkAlert({ ...DefaultSettings, appLinks: true }, true),
        ).toBe(true))
})

describe('shouldSkipFileWarning', () => {
    test('padrão tira o aviso de arquivo', () =>
        expect(shouldSkipFileWarning(DefaultSettings)).toBe(true))

    test('desligado mantém o aviso', () =>
        expect(
            shouldSkipFileWarning({ ...DefaultSettings, files: false }),
        ).toBe(false))
})
