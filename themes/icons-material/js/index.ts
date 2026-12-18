/// <reference types="@huecord/themes-api" />

import icons from './icons.json'

export default plugin({
    preInit({ themes }) {
        themes.registerGroup('huecord', {
            name: 'HueCord',
            description: 'Pacotes de ícones escolhidos pelo HueCord',
        })

        themes.registerIconPack('huecord', 'material', {
            name: 'Ícones Material',
            description:
                'Ícones Material Symbols Rounded, criados pelo Google. Licença Apache 2.0.',
            icons,
        })
    },
})
