/// <reference types="@huecord/themes-api" />

import { Groups, Palettes } from './palettes'
import { themeColorsOf } from './recolor'

export default plugin({
    preInit({ themes }) {
        for (const [id, group] of Object.entries(Groups))
            themes.registerGroup(id, group)

        for (const palette of Palettes)
            themes.registerTheme(palette.group, palette.id, {
                name: palette.name,
                description: palette.description,
                getColors: discord => themeColorsOf(palette, discord),
            })
    },
})
