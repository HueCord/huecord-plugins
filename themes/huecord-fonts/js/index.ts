/// <reference types="@huecord/themes-api" />

import { familiesOf } from './families'
import { Fonts } from './fonts'

export default plugin({
    preInit({ themes }) {
        themes.registerGroup('huecord', {
            name: 'HueCord',
            description: 'Fontes livres escolhidas pelo HueCord',
        })

        for (const font of Fonts)
            themes.registerFontPack('huecord', font.id, {
                name: font.name,
                description: font.description,
                families: familiesOf(font),
            })
    },
})
