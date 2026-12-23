import { expect, describe as group, test } from 'bun:test'
import { describe, disguise } from '../voice'

const real = { selfMute: false, selfDeaf: false, channelId: '1' }

group('disguise', () => {
    test('desligado não mexe no estado', () =>
        expect(disguise(real, { mute: false, deaf: false })).toBe(real))

    test('parecer mutado muda só o microfone', () =>
        expect(disguise(real, { mute: true, deaf: false })).toEqual({
            selfMute: true,
            selfDeaf: false,
            channelId: '1',
        }))

    test('parecer com o áudio desativado também mostra o microfone cortado', () =>
        expect(disguise(real, { mute: false, deaf: true })).toEqual({
            selfMute: true,
            selfDeaf: true,
            channelId: '1',
        }))

    test('nunca esconde o áudio desativado de verdade', () =>
        expect(
            disguise(
                { selfMute: true, selfDeaf: true },
                { mute: true, deaf: false },
            ),
        ).toEqual({ selfMute: true, selfDeaf: true }))

    test('não altera o objeto original', () => {
        disguise(real, { mute: true, deaf: true })
        expect(real.selfMute).toBe(false)
    })
})

group('describe', () => {
    test('avisa que o microfone continua ligado', () => {
        expect(describe({ mute: true, deaf: false })).toContain('microfone')
        expect(describe({ mute: false, deaf: true })).toContain('ouvindo')
        expect(describe({ mute: false, deaf: false })).toContain('Desligado')
    })
})
