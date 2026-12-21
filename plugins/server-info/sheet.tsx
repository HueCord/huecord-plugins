import { ToastActionCreators } from '@huecord/discord/actions'
import { Design } from '@huecord/discord/design'
import { Clipboard } from '@huecord/externals/react-native-clipboard'
import { useEffect, useMemo, useState } from 'react'
import { Image, View } from 'react-native'
import { fetchUserName, readGuild } from './guild'
import { buildSections, guildImages, imageUrl } from './info'
import type { InfoRow } from './info'

const {
    ActionSheet,
    BottomSheetTitleHeader,
    Stack,
    TableRow,
    TableRowGroup,
    Text,
} = Design

const Title = 'Informações do servidor'
const IconSize = 40

function copy(text: string) {
    Clipboard.setString(text)
    ToastActionCreators.open('HUECORD_SERVER_INFO_COPIED', {
        text: 'Copiado para a área de transferência',
    })
}

function useOwnerName(
    ownerId: string | null | undefined,
    cached: string | null,
) {
    const [name, setName] = useState(cached)

    useEffect(() => {
        if (cached || !ownerId) return
        let active = true
        fetchUserName(ownerId)
            .then(found => {
                if (active && found) setName(found)
            })
            .catch(() => {})
        return () => {
            active = false
        }
    }, [ownerId, cached])

    return name
}

function Row({ row }: { row: InfoRow }) {
    const { copy: text } = row
    return (
        <TableRow
            label={row.label}
            subLabel={row.value}
            onPress={text ? () => copy(text) : undefined}
        />
    )
}

export default function ServerInfoSheet({ guildId }: { guildId: string }) {
    const guild = useMemo(() => readGuild(guildId), [guildId])
    const ownerName = useOwnerName(guild?.ownerId, guild?.ownerName ?? null)

    if (!guild)
        return (
            <ActionSheet>
                <BottomSheetTitleHeader title={Title} />
                <Text variant="text-md/medium" color="text-muted">
                    Não foi possível encontrar este servidor.
                </Text>
            </ActionSheet>
        )

    const sections = buildSections({ ...guild, ownerName }, Date.now())
    const icon = imageUrl('icons', guild.id, guild.icon, 128)

    return (
        <ActionSheet scrollable startExpanded>
            <BottomSheetTitleHeader
                title={guild.name}
                subtitle={Title}
                leading={
                    icon ? (
                        <Image
                            source={{ uri: icon }}
                            style={{
                                width: IconSize,
                                height: IconSize,
                                borderRadius: IconSize / 2,
                            }}
                        />
                    ) : undefined
                }
            />
            <Stack spacing={16} style={{ paddingBottom: 16 }}>
                {guildImages(guild).map(image => (
                    <View key={image.url}>
                        <Text
                            variant="text-sm/semibold"
                            color="text-muted"
                            style={{ marginBottom: 6 }}
                        >
                            {image.label}
                        </Text>
                        <Image
                            source={{ uri: image.url }}
                            resizeMode="cover"
                            style={{
                                width: '100%',
                                aspectRatio: 16 / 9,
                                borderRadius: 12,
                            }}
                        />
                    </View>
                ))}
                {sections.map(section => (
                    <TableRowGroup key={section.title} title={section.title}>
                        {section.rows.map(row => (
                            <Row key={row.label} row={row} />
                        ))}
                    </TableRowGroup>
                ))}
                <Text variant="text-xs/medium" color="text-muted">
                    Toque em um item com ID ou link para copiar.
                </Text>
            </Stack>
        </ActionSheet>
    )
}
