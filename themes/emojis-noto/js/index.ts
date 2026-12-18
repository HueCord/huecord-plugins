/// <reference types="@huecord/themes-api" />

export default plugin({
    preInit({ themes }) {
        themes.registerGroup('huecord', {
            name: 'HueCord',
            description: 'Pacotes de emojis do HueCord',
        })

        themes.registerEmojiPack('huecord', 'noto', {
            name: 'Emojis Noto',
            description:
                'Os emojis Noto Color Emoji, do projeto Noto do Google. Licença Apache 2.0, com bandeiras em domínio público.',
            images: 'assets/emoji',
        })
    },
})
