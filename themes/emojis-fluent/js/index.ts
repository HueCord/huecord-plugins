/// <reference types="@huecord/themes-api" />

export default plugin({
    preInit({ themes }) {
        themes.registerGroup('huecord', {
            name: 'HueCord',
            description: 'Pacotes de emojis do HueCord',
        })

        themes.registerEmojiPack('huecord', 'fluent', {
            name: 'Emojis Fluent',
            description:
                'Os emojis Fluent Emoji, da Microsoft, no estilo plano. Licença MIT. As bandeiras vêm do Noto Emoji, em domínio público.',
            images: 'assets/emoji',
        })
    },
})
