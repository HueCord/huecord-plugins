/// <reference types="@huecord/themes-api" />

export default plugin({
    preInit({ themes }) {
        themes.registerGroup('huecord', {
            name: 'HueCord',
            description: 'Pacotes de emojis do HueCord',
        })

        themes.registerEmojiPack('huecord', 'twemoji', {
            name: 'Emojis Twemoji',
            description:
                'Os emojis Twemoji, criados pelo Twitter e mantidos pela comunidade no projeto jdecked/twemoji. Licença CC BY 4.0.',
            images: 'assets/emoji',
        })
    },
})
