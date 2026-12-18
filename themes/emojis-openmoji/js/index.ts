/// <reference types="@huecord/themes-api" />

export default plugin({
    preInit({ themes }) {
        themes.registerGroup('huecord', {
            name: 'HueCord',
            description: 'Pacotes de emojis do HueCord',
        })

        themes.registerEmojiPack('huecord', 'openmoji', {
            name: 'Emojis OpenMoji',
            description:
                'Todos os emojis criados pelo OpenMoji, o projeto aberto de emojis e ícones. Licença CC BY-SA 4.0.',
            images: 'assets/emoji',
        })
    },
})
