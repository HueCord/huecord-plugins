import { lookupModule } from '@huecord/modules/finders'
import { withProps } from '@huecord/modules/finders/filters'

export const discord = {
    get AppearanceManager() {
        return lookupModule(withProps('updateTheme'))
    },
    get FormDivider() {
        return lookupModule(withProps('DIVIDER_COLORS'))
    },
    get tokenRef() {
        return lookupModule(withProps('SemanticColor'))
    },
    get tokens() {
        return lookupModule(withProps('unsafe_rawColors', 'colors'))
    },
    useToken(color: string, theme?: string): string {
        const [{ useToken: fn } = {} as any] = lookupModule(
            withProps<{ useToken(color: string, theme?: string): string }>(
                'useToken',
            ),
        ) as [{ useToken(color: string, theme?: string): string }, number]
        return fn(color, theme)
    },
}
