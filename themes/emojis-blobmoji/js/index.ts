/// <reference types="@huecord/themes-api" />

export default plugin({
    preInit({ themes }) {
        themes.registerGroup('huecord', {
            name: 'HueCord',
            description: 'Pacotes de emojis do HueCord',
        })

        themes.registerEmojiPack('huecord', 'blobmoji', {
            name: 'Emojis Blobmoji',
            description:
                'Os emojis Blob de volta, pelo projeto Blobmoji, derivado do Noto Emoji do Google. Licença Apache 2.0.',
            images: 'assets/emoji',
        })
    },
})
