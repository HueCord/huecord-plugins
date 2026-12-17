export interface Settings {
    chat: boolean
    pickers: boolean
    profiles: boolean
    shop: boolean
    banners: boolean
    settings: boolean
}

export type ComponentGroup = Exclude<keyof Settings, 'settings'>

export const DefaultSettings: Settings = {
    chat: true,
    pickers: true,
    profiles: true,
    shop: true,
    banners: true,
    settings: true,
}

export const Groups: Record<
    keyof Settings,
    { label: string; description: string; icon: string }
> = {
    chat: {
        label: 'Botão de presente',
        description: 'Esconde o botão de presente na caixa de mensagem.',
        icon: 'GiftIcon',
    },
    pickers: {
        label: 'Seletor de emojis e figurinhas',
        description: 'Esconde os avisos de exclusivo do Nitro nas buscas.',
        icon: 'ReactionIcon',
    },
    profiles: {
        label: 'Perfis',
        description: 'Esconde os cartões e botões de oferta nos perfis.',
        icon: 'UserCircleIcon',
    },
    shop: {
        label: 'Loja',
        description: 'Esconde a Loja e os anúncios de decorações e efeitos.',
        icon: 'ShopIcon',
    },
    banners: {
        label: 'Banners de Nitro',
        description: 'Esconde banners e barras de "Experimente o Nitro".',
        icon: 'NitroWheelIcon',
    },
    settings: {
        label: 'Nitro e Loja nas Configurações',
        description:
            'Esconde as entradas de Nitro, impulsos e Loja. Desligue para gerenciar a sua assinatura.',
        icon: 'SettingsIcon',
    },
}

export const ComponentPaths: Record<ComponentGroup, string[]> = {
    chat: [
        'modules/chat_input/native/action_buttons/ChatInputActionButtonGift.tsx',
        'modules/chat_input/native/GiftIconTrinketsAnimation.tsx',
    ],
    pickers: [
        'modules/emoji_picker/native/components/EmojiPickerPremiumSearchUpsell.tsx',
        'modules/stickers/native/StickerPickerPremiumSearchUpsell.tsx',
        'modules/premium/roadblocks/native/views/PremiumExpressionPickerSearchUpsell.tsx',
        'modules/channel_text_area/native/ChannelAutocompleteEmojiUpsell.tsx',
    ],
    profiles: [
        'modules/user_profile/native/UserProfilePremiumUpsellCard.tsx',
        'modules/user_profile/native/UserProfileUpsellButton.tsx',
        'modules/user_profile/native/UserProfileUpsellCardV2.tsx',
        'modules/user_profile/native/UserProfileFloatingUpsell.tsx',
        'modules/user_profile/native/UserProfileTryItOutGetPremiumUpsell.tsx',
        'modules/user_profile/native/UserProfileDismissibleUpsells.tsx',
    ],
    shop: [
        'modules/collectibles/native/CollectiblesShopEntryButton.tsx',
        'modules/collectibles/native/ShopNitroUpsellBanner.tsx',
        'modules/collectibles/native/MobileShopButtonCoachmark.tsx',
    ],
    banners: [
        'modules/saved_messages/native/NitroLimitUpsellBar.tsx',
        'modules/group_dm/native/GroupDMNitroUpsellBanner.tsx',
        'modules/premium/promotions/native/MarketingPageBannerTile.tsx',
    ],
}

export const HiddenSettingKeys: ReadonlySet<string> = new Set([
    'PREMIUM',
    'NITRO',
    'GET_NITRO',
    'NITRO_HOME',
    'GIFTING',
    'GUILD_BOOSTING',
    'PREMIUM_GUILD_SUBSCRIPTIONS',
    'COLLECTIBLES_SHOP',
    'SHOP',
])

export const SettingsOverviewPath =
    'modules/user_settings/overview/native/SettingsOverviewScreen.tsx'
