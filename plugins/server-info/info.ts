export interface GuildSnapshot {
    id: string
    name: string
    icon?: string | null
    banner?: string | null
    splash?: string | null
    description?: string | null
    ownerId?: string | null
    ownerName?: string | null
    premiumTier?: number
    premiumSubscriberCount?: number
    verificationLevel?: number
    features: string[]
    vanityURLCode?: string | null
    memberCount?: number | null
    channelTypes: number[]
    roleCount?: number | null
    joinedAt?: number | null
}

export interface InfoRow {
    label: string
    value?: string
    copy?: string
}

export interface InfoSection {
    title: string
    rows: InfoRow[]
}

export interface ChannelCounts {
    text: number
    voice: number
    category: number
    total: number
}

export interface UserLike {
    username: string
    global_name?: string | null
    globalName?: string | null
    discriminator?: string
}

export type ImageKind = 'icons' | 'banners' | 'splashes'

const DiscordEpoch = 1420070400000n
const Snowflake = /^\d{1,20}$/
const Day = 24 * 60 * 60 * 1000
const Cdn = 'https://cdn.discordapp.com'

const TextChannelTypes = new Set([0, 5, 15, 16])
const VoiceChannelTypes = new Set([2, 13])
const CategoryChannelType = 4

const VerificationLabels = [
    'Nenhum',
    'Baixo: e-mail verificado',
    'Médio: conta com mais de 5 minutos',
    'Alto: membro há mais de 10 minutos',
    'Muito alto: telefone verificado',
]

const FeatureLabels: Record<string, string> = {
    ANIMATED_BANNER: 'Banner animado',
    ANIMATED_ICON: 'Ícone animado',
    APPLICATION_COMMAND_PERMISSIONS_V2: 'Permissões de comandos v2',
    AUTO_MODERATION: 'AutoMod',
    BANNER: 'Banner',
    COMMUNITY: 'Comunidade',
    CREATOR_MONETIZABLE_PROVISIONAL: 'Monetização de criador',
    CREATOR_STORE_PAGE: 'Loja do criador',
    DEVELOPER_SUPPORT_SERVER: 'Servidor de suporte de app',
    DISCOVERABLE: 'Aparece no Explorar',
    ENHANCED_ROLE_COLORS: 'Cores de cargo aprimoradas',
    FEATURABLE: 'Pode ser destacado',
    GUILD_ONBOARDING: 'Integração de novos membros',
    GUILD_TAGS: 'Tag do servidor',
    GUILD_WEB_PAGE_VANITY_URL: 'Página web personalizada',
    HUB: 'Hub estudantil',
    INVITE_SPLASH: 'Fundo de convite',
    INVITES_DISABLED: 'Convites pausados',
    MEMBER_VERIFICATION_GATE_ENABLED: 'Verificação de membros',
    MORE_SOUNDBOARD: 'Mais sons na mesa de som',
    MORE_STICKERS: 'Mais figurinhas',
    NEWS: 'Canais de anúncios',
    PARTNERED: 'Parceiro',
    PREVIEW_ENABLED: 'Pré-visualização',
    RAID_ALERTS_DISABLED: 'Alertas de raid desligados',
    ROLE_ICONS: 'Ícones de cargo',
    ROLE_SUBSCRIPTIONS_AVAILABLE_FOR_PURCHASE: 'Assinaturas de cargo à venda',
    ROLE_SUBSCRIPTIONS_ENABLED: 'Assinaturas de cargo',
    SOUNDBOARD: 'Mesa de som',
    TICKETED_EVENTS_ENABLED: 'Eventos pagos',
    VANITY_URL: 'URL personalizada',
    VERIFIED: 'Verificado',
    VIP_REGIONS: 'Regiões VIP',
    WELCOME_SCREEN_ENABLED: 'Tela de boas-vindas',
}

const pad = (value: number) => String(value).padStart(2, '0')

const plural = (count: number, one: string, many: string) =>
    `${count} ${count === 1 ? one : many}`

export function snowflakeToTime(id: string): number | undefined {
    if (!Snowflake.test(id)) return undefined
    return Number((BigInt(id) >> 22n) + DiscordEpoch)
}

export function formatDate(time: number): string {
    const date = new Date(time)
    return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} às ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function formatAge(from: number, now: number): string {
    const start = new Date(from)
    const end = new Date(now)
    let months =
        (end.getFullYear() - start.getFullYear()) * 12 +
        end.getMonth() -
        start.getMonth()
    if (end.getDate() < start.getDate()) months--

    if (months >= 12) {
        const years = Math.floor(months / 12)
        return `há ${plural(years, 'ano', 'anos')}`
    }
    if (months >= 1) return `há ${plural(months, 'mês', 'meses')}`

    const days = Math.floor((now - from) / Day)
    if (days >= 1) return `há ${plural(days, 'dia', 'dias')}`
    return 'hoje'
}

export function formatCount(value: number): string {
    const digits = String(Math.max(0, Math.trunc(value)))
    return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

export function verificationLabel(level: number): string {
    return VerificationLabels[level] ?? `Desconhecido (${level})`
}

export function boostLabel(tier: number): string {
    return tier > 0 ? `Nível ${tier}` : 'Sem nível'
}

export function featureLabel(feature: string): string {
    const known = FeatureLabels[feature]
    if (known) return known
    const words = feature.toLowerCase().split('_').filter(Boolean).join(' ')
    return words.charAt(0).toUpperCase() + words.slice(1)
}

export function featureList(features: Iterable<string>): string[] {
    return [...new Set([...features].map(featureLabel))].sort((a, b) =>
        a.localeCompare(b, 'pt-BR'),
    )
}

export function countChannels(types: number[]): ChannelCounts {
    const counts: ChannelCounts = { text: 0, voice: 0, category: 0, total: 0 }
    for (const type of types) {
        if (TextChannelTypes.has(type)) counts.text++
        else if (VoiceChannelTypes.has(type)) counts.voice++
        else if (type === CategoryChannelType) counts.category++
    }
    counts.total = counts.text + counts.voice
    return counts
}

export function channelSummary(counts: ChannelCounts): string {
    if (!counts.total && !counts.category) return 'Nenhum canal visível'

    const parts = [
        counts.text && `${counts.text} de texto`,
        counts.voice && `${counts.voice} de voz`,
        counts.category && plural(counts.category, 'categoria', 'categorias'),
    ].filter(Boolean)

    return `${plural(counts.total, 'canal', 'canais')}: ${parts.join(', ')}`
}

export function displayUser(user: UserLike): string {
    if (user.discriminator && user.discriminator !== '0')
        return `${user.username}#${user.discriminator}`

    const shown = user.global_name ?? user.globalName
    return shown ? `${shown} (@${user.username})` : `@${user.username}`
}

export function imageUrl(
    kind: ImageKind,
    id: string,
    hash: string | null | undefined,
    size: number,
): string | undefined {
    if (!hash) return undefined
    return `${Cdn}/${kind}/${id}/${hash}.png?size=${size}`
}

export function guildImages(
    guild: GuildSnapshot,
): { label: string; url: string }[] {
    const images = [
        {
            label: 'Banner',
            url: imageUrl('banners', guild.id, guild.banner, 1024),
        },
        {
            label: 'Fundo de convite',
            url: imageUrl('splashes', guild.id, guild.splash, 1024),
        },
    ]
    return images.filter(
        (image): image is { label: string; url: string } => !!image.url,
    )
}

function generalRows(guild: GuildSnapshot, now: number): InfoRow[] {
    const rows: InfoRow[] = [{ label: 'ID', value: guild.id, copy: guild.id }]

    rows.push(
        guild.ownerId
            ? {
                  label: 'Dono',
                  value: guild.ownerName ?? guild.ownerId,
                  copy: guild.ownerId,
              }
            : { label: 'Dono', value: 'Desconhecido' },
    )

    const createdAt = snowflakeToTime(guild.id)
    if (createdAt !== undefined)
        rows.push({
            label: 'Criado em',
            value: `${formatDate(createdAt)} (${formatAge(createdAt, now)})`,
        })

    if (guild.joinedAt)
        rows.push({
            label: 'Você entrou em',
            value: `${formatDate(guild.joinedAt)} (${formatAge(guild.joinedAt, now)})`,
        })

    if (typeof guild.memberCount === 'number')
        rows.push({ label: 'Membros', value: formatCount(guild.memberCount) })

    rows.push({
        label: 'Canais',
        value: channelSummary(countChannels(guild.channelTypes)),
    })

    if (typeof guild.roleCount === 'number')
        rows.push({ label: 'Cargos', value: formatCount(guild.roleCount) })

    if (guild.description)
        rows.push({ label: 'Descrição', value: guild.description })

    return rows
}

export function buildSections(
    guild: GuildSnapshot,
    now: number,
): InfoSection[] {
    const sections: InfoSection[] = [
        { title: 'Geral', rows: generalRows(guild, now) },
        {
            title: 'Impulsos',
            rows: [
                { label: 'Nível', value: boostLabel(guild.premiumTier ?? 0) },
                {
                    label: 'Impulsos',
                    value: formatCount(guild.premiumSubscriberCount ?? 0),
                },
            ],
        },
        {
            title: 'Segurança',
            rows: [
                {
                    label: 'Nível de verificação',
                    value:
                        typeof guild.verificationLevel === 'number'
                            ? verificationLabel(guild.verificationLevel)
                            : 'Desconhecido',
                },
            ],
        },
    ]

    if (guild.vanityURLCode)
        sections.push({
            title: 'Convite',
            rows: [
                {
                    label: 'URL personalizada',
                    value: `discord.gg/${guild.vanityURLCode}`,
                    copy: `https://discord.gg/${guild.vanityURLCode}`,
                },
            ],
        })

    const features = featureList(guild.features)
    if (features.length)
        sections.push({
            title: `Recursos (${features.length})`,
            rows: [{ label: features.join(' • ') }],
        })

    return sections
}
