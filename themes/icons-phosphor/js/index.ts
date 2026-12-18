/// <reference types="@huecord/themes-api" />

import icons from './icons.json'

export default plugin({
    preInit({ themes }) {
        themes.registerGroup('huecord', {
            name: 'HueCord',
            description: 'Pacotes de ícones escolhidos pelo HueCord',
        })

        themes.registerIconPack('huecord', 'phosphor', {
            name: 'Ícones Phosphor',
            description:
                'Ícones Phosphor no estilo regular, criados pela Phosphor Icons. Licença MIT.',
            icons,
        })
    },
})
