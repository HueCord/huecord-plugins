/// <reference types="@huecord/themes-api" />

import icons from './icons.json'

export default plugin({
    preInit({ themes }) {
        themes.registerGroup('huecord', {
            name: 'HueCord',
            description: 'Pacotes de ícones escolhidos pelo HueCord',
        })

        themes.registerIconPack('huecord', 'lucide', {
            name: 'Ícones Lucide',
            description:
                'Ícones Lucide, criados pela comunidade do projeto Lucide. Licença ISC.',
            icons,
        })
    },
})
