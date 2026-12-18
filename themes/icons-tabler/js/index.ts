/// <reference types="@huecord/themes-api" />

import icons from './icons.json'

export default plugin({
    preInit({ themes }) {
        themes.registerGroup('huecord', {
            name: 'HueCord',
            description: 'Pacotes de ícones escolhidos pelo HueCord',
        })

        themes.registerIconPack('huecord', 'tabler', {
            name: 'Ícones Tabler',
            description:
                'Ícones Tabler Icons no estilo contorno, criados por Paweł Kuna. Licença MIT.',
            icons,
        })
    },
})
