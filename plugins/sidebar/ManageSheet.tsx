import { ActionSheetActionCreators } from '@huecord/discord/actions'
import { Design } from '@huecord/discord/design'
import { View } from 'react-native'
import ButtonList from './ButtonList'
import type { JsonStorage } from '@huecord/json-storage'
import type { Settings } from './ButtonList'

const { ActionSheet, BottomSheetTitleHeader, Stack, Text } = Design

const SheetKey = 'HueCordSidebarButtons'

function ManageSheet({ storage }: { storage: JsonStorage<Settings> }) {
    return (
        <ActionSheet scrollable>
            <BottomSheetTitleHeader title="Botões da barra lateral" />
            <View style={{ padding: 16 }}>
                <Stack spacing={16}>
                    <ButtonList storage={storage} />
                    <Text variant="text-sm/medium" color="text-muted">
                        Ocultar o botão não desliga o plugin. Se ocultar todos,
                        volte por Configurações, Plugins, Barra lateral.
                    </Text>
                </Stack>
            </View>
        </ActionSheet>
    )
}

export function openManageSheet(storage: JsonStorage<Settings>) {
    ActionSheetActionCreators.openLazy(
        Promise.resolve({ default: ManageSheet }),
        SheetKey,
        { storage },
    )
}
