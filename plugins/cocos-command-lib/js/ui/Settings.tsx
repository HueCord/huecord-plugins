import Page from '@huecord/components/Page'
import { Design } from '@huecord/discord/design'
import { ReactNative } from '@huecord/react'
import Commands from './Commands'
import DonateCard from './DonateCard'

export default function Settings() {
    const { ScrollView, View } = ReactNative
    const { Stack } = Design

    return (
        <Page>
            <View style={{ flex: 1, position: 'relative' }}>
                <ScrollView contentContainerStyle={{ padding: 0 }}>
                    <Stack>
                        <DonateCard />
                        <Commands />
                    </Stack>
                </ScrollView>
            </View>
        </Page>
    )
}
