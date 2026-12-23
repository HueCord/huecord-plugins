import { lookupModuleWithImportedPath } from '@huecord/discord/utils/modules/finders'
import { lookupModule } from '@huecord/modules/finders'
import { withDependencies, withProps } from '@huecord/modules/finders/filters'
import type { ReactElement } from 'react'

export interface PageProps {
    source: { html: string; baseUrl?: string }
    onMessage(event: { nativeEvent: { data: string } }): void
}

type Render<Props, Result> = (props: Props) => ReactElement<Result>

interface WidgetProps {
    siteKey: string
    rqdata: string | undefined
    backgroundColor: string
    onVerify(token: string): void
    onError(reason: string): void
}

export type InlineHcaptcha = Render<WidgetProps, object>

interface CaptchaModule {
    InlineHcaptcha?: InlineHcaptcha
}

const Path = 'utils/native/CaptchaUtils.tsx'

const Dependencies = [
    'modules/user_settings/LocaleStore.tsx',
    'modules/user_settings/ThemeStore.tsx',
    'utils/AnalyticsUtils.tsx',
    'actions/ModalActionCreators.tsx',
]

let found: InlineHcaptcha | undefined

function lookup() {
    const [loaded] = lookupModuleWithImportedPath<CaptchaModule>(Path)
    if (loaded) return loaded

    const ids = Dependencies.flatMap(
        path => lookupModuleWithImportedPath(path)[1] ?? [],
    )
    if (ids.length !== Dependencies.length) return undefined
    return lookupModule(
        withProps<CaptchaModule>('InlineHcaptcha').and(
            withDependencies(withDependencies.unordered(ids)),
        ),
    )[0] as CaptchaModule | undefined
}

export function findHcaptcha() {
    found ??= lookup()?.InlineHcaptcha
    return typeof found === 'function' ? found : undefined
}
