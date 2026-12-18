/// <reference types="@huecord/themes-api" />

import icons from './icons.json'

export default plugin({
    preInit({ themes }) {
        themes.registerGroup('huecord', {
            name: 'HueCord',
            description: 'Pacotes de ícones escolhidos pelo HueCord',
        })

        themes.registerIconPack('huecord', 'fluent', {
            name: 'Ícones Fluent',
            description:
                'Ícones Fluent UI System Icons no estilo regular, criados pela Microsoft. Licença MIT.',
            icons,
        })
    },
})
