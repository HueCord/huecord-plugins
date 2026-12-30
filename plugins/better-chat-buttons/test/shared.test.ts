import { expect, test } from 'bun:test'
import { DefaultSettings, withDefaults } from '../js/shared'

test('configurações vazias ou antigas recebem os valores padrão', () => {
    expect(withDefaults(undefined)).toEqual(DefaultSettings)
    expect(withDefaults({ hide: { gift: false } })).toEqual({
        ...DefaultSettings,
        hide: { ...DefaultSettings.hide, gift: false },
    })
})
