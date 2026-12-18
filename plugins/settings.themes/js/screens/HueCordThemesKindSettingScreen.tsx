import { getAssetIdByName } from '@huecord/assets'
import Page from '@huecord/components/Page'
import { Design } from '@huecord/discord/design'
import { useLayoutEffect } from 'react'
import { Downloadable } from '../components/Downloadable'
import { OptionList } from '../components/OptionList'
import { RouteNames, Setting } from '../constants'
import { FontRoleLabels, Kinds, useKindSections } from '../utils/kinds'
import type { KindRouteParams } from '../types'

const { IconButton } = Design

const SettingsIcon = getAssetIdByName('SettingsIcon')!

interface Props {
    navigation: {
        setOptions(options: object): void
        navigate(route: string): void
    }
    route: { params: KindRouteParams }
}

export default function HueCordThemesKindSettingScreen({
    navigation,
    route: {
        params: { kind, role },
    },
}: Props) {
    const sections = useKindSections(kind, role)
    const { tab, empty } = Kinds[kind]
    const title = role ? FontRoleLabels[role] : tab
    const individualFonts = kind === 'fontPacks' && !role

    const settings = individualFonts
        ? {
              label: 'Fontes individuais',
              route: Setting.HueCordThemesFontFamilies,
          }
        : kind === 'themes'
          ? { label: 'Plano de fundo', route: Setting.HueCordThemesBackground }
          : undefined

    useLayoutEffect(() => {
        navigation.setOptions({
            title,
            headerRight: settings
                ? () => (
                      <IconButton
                          style={{ marginInlineEnd: 8 }}
                          size="sm"
                          variant="secondary"
                          icon={SettingsIcon}
                          accessibilityLabel={settings.label}
                          onPress={() =>
                              navigation.navigate(RouteNames[settings.route])
                          }
                      />
                  )
                : undefined,
        })
    }, [navigation, title, settings?.route])

    return (
        <Page>
            <OptionList
                kind={kind}
                sections={sections}
                empty={sections.length === 1 ? empty : undefined}
                footer={role ? undefined : <Downloadable kind={kind} />}
            />
        </Page>
    )
}
