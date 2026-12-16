import { lookupModule } from '@huecord/modules/finders'
import { withProps } from '@huecord/modules/finders/filters'

export const AppearanceManager = lookupModule(withProps('updateTheme'))
export const FormDivider = lookupModule(withProps('DIVIDER_COLORS'))
export const tokenRef = lookupModule(withProps('SemanticColor'))
export const tokens = lookupModule(withProps('unsafe_rawColors', 'colors'))

export const useToken = (color: string, theme?: string): string => {
    const [{ useToken: fn } = {} as any] = lookupModule(
        withProps<{ useToken(color: string, theme?: string): string }>(
            'useToken',
        ),
    ) as [{ useToken(color: string, theme?: string): string }, number]
    return fn(color, theme)
}
