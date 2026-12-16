/// <reference path="./globals.d.ts" />
/// <reference path="./lib/assets.d.ts" />
/// <reference path="./lib/assets/types.d.ts" />
/// <reference path="./lib/components.d.ts" />
/// <reference path="./lib/components/FormSwitch.d.ts" />
/// <reference path="./lib/components/Page.d.ts" />
/// <reference path="./lib/components/SearchInput.d.ts" />
/// <reference path="./lib/components/TableRowAssetIcon.d.ts" />
/// <reference path="./lib/components/types.d.ts" />
/// <reference path="./lib/discord/actions.d.ts" />
/// <reference path="./lib/discord/common/app-start-performance.d.ts" />
/// <reference path="./lib/discord/common/constants.d.ts" />
/// <reference path="./lib/discord/common/flux.d.ts" />
/// <reference path="./lib/discord/common/import-tracker.d.ts" />
/// <reference path="./lib/discord/common/logger.d.ts" />
/// <reference path="./lib/discord/common/tokens.d.ts" />
/// <reference path="./lib/discord/common/utils.d.ts" />
/// <reference path="./lib/discord/design.d.ts" />
/// <reference path="./lib/discord/flux.d.ts" />
/// <reference path="./lib/discord/modules/main_tabs_v2.d.ts" />
/// <reference path="./lib/discord/modules/settings.d.ts" />
/// <reference path="./lib/discord/modules/settings/renderer.d.ts" />
/// <reference path="./lib/discord/native.d.ts" />
/// <reference path="./lib/discord/types.d.ts" />
/// <reference path="./lib/discord/utils/modules/finders.d.ts" />
/// <reference path="./lib/discord/utils/modules/metro/subscriptions.d.ts" />
/// <reference path="./lib/externals/browserify.d.ts" />
/// <reference path="./lib/externals/gorhom.d.ts" />
/// <reference path="./lib/externals/react-native-clipboard.d.ts" />
/// <reference path="./lib/externals/react-native-community.d.ts" />
/// <reference path="./lib/externals/react-native-safe-area-context.d.ts" />
/// <reference path="./lib/externals/react-navigation.d.ts" />
/// <reference path="./lib/externals/shopify.d.ts" />
/// <reference path="./lib/externals/zustand.d.ts" />
/// <reference path="./lib/json-storage.d.ts" />
/// <reference path="./lib/json-storage/types.d.ts" />
/// <reference path="./lib/modules/finders.d.ts" />
/// <reference path="./lib/modules/finders/filters.d.ts" />
/// <reference path="./lib/modules/metro.d.ts" />
/// <reference path="./lib/modules/native.d.ts" />
/// <reference path="./lib/modules/native/app.d.ts" />
/// <reference path="./lib/modules/native/fs.d.ts" />
/// <reference path="./lib/modules/types.d.ts" />
/// <reference path="./lib/patcher.d.ts" />
/// <reference path="./lib/patcher/types.d.ts" />
/// <reference path="./lib/plugins/constants.d.ts" />
/// <reference path="./lib/plugins/types.d.ts" />
/// <reference path="./lib/plugins/utils.d.ts" />
/// <reference path="./lib/react.d.ts" />
/// <reference path="./lib/react/jsx-runtime.d.ts" />
/// <reference path="./lib/react/native.d.ts" />
/// <reference path="./lib/react/types.d.ts" />
/// <reference path="./lib/utils/callback.d.ts" />
/// <reference path="./lib/utils/discord.d.ts" />
/// <reference path="./lib/utils/error.d.ts" />
/// <reference path="./lib/utils/modules/lazy.d.ts" />
/// <reference path="./lib/utils/object.d.ts" />
/// <reference path="./lib/utils/promise.d.ts" />
/// <reference path="./lib/utils/proxy.d.ts" />
/// <reference path="./lib/utils/react.d.ts" />
/// <reference path="./lib/utils/tree.d.ts" />
/// <reference path="./lib/utils/types.d.ts" />

declare module '@huecord/assets' {
    export * from '#lib/assets'
}

declare module '@huecord/assets/types' {
    export * from '#lib/assets/types'
}

declare module '@huecord/components' {
    export * from '#lib/components'
}

declare module '@huecord/components/FormSwitch' {
    export * from '#lib/components/FormSwitch'
    export { default } from '#lib/components/FormSwitch'
}

declare module '@huecord/components/Page' {
    export * from '#lib/components/Page'
    export { default } from '#lib/components/Page'
}

declare module '@huecord/components/SearchInput' {
    export * from '#lib/components/SearchInput'
    export { default } from '#lib/components/SearchInput'
}

declare module '@huecord/components/TableRowAssetIcon' {
    export * from '#lib/components/TableRowAssetIcon'
    export { default } from '#lib/components/TableRowAssetIcon'
}

declare module '@huecord/components/types' {
    export * from '#lib/components/types'
}

declare module '@huecord/discord/actions' {
    export * from '#lib/discord/actions'
}

declare module '@huecord/discord/common/app-start-performance' {
    export * from '#lib/discord/common/app-start-performance'
}

declare module '@huecord/discord/common/constants' {
    export * from '#lib/discord/common/constants'
}

declare module '@huecord/discord/common/flux' {
    export * from '#lib/discord/common/flux'
}

declare module '@huecord/discord/common/import-tracker' {
    export * from '#lib/discord/common/import-tracker'
}

declare module '@huecord/discord/common/logger' {
    export * from '#lib/discord/common/logger'
}

declare module '@huecord/discord/common/tokens' {
    export * from '#lib/discord/common/tokens'
}

declare module '@huecord/discord/common/utils' {
    export * from '#lib/discord/common/utils'
}

declare module '@huecord/discord/design' {
    export * from '#lib/discord/design'
}

declare module '@huecord/discord/flux' {
    export * from '#lib/discord/flux'
}

declare module '@huecord/discord/modules/main_tabs_v2' {
    export * from '#lib/discord/modules/main_tabs_v2'
}

declare module '@huecord/discord/modules/settings' {
    export * from '#lib/discord/modules/settings'
}

declare module '@huecord/discord/modules/settings/renderer' {
    export * from '#lib/discord/modules/settings/renderer'
}

declare module '@huecord/discord/native' {
    export * from '#lib/discord/native'
}

declare module '@huecord/discord/types' {
    export * from '#lib/discord/types'
}

declare module '@huecord/discord/utils/modules/finders' {
    export * from '#lib/discord/utils/modules/finders'
}

declare module '@huecord/discord/utils/modules/metro/subscriptions' {
    export * from '#lib/discord/utils/modules/metro/subscriptions'
}

declare module '@huecord/externals/browserify' {
    export * from '#lib/externals/browserify'
}

declare module '@huecord/externals/gorhom' {
    export * from '#lib/externals/gorhom'
}

declare module '@huecord/externals/react-native-clipboard' {
    export * from '#lib/externals/react-native-clipboard'
}

declare module '@huecord/externals/react-native-community' {
    export * from '#lib/externals/react-native-community'
}

declare module '@huecord/externals/react-native-safe-area-context' {
    export * from '#lib/externals/react-native-safe-area-context'
}

declare module '@huecord/externals/react-navigation' {
    export * from '#lib/externals/react-navigation'
}

declare module '@huecord/externals/shopify' {
    export * from '#lib/externals/shopify'
}

declare module '@huecord/externals/zustand' {
    export * from '#lib/externals/zustand'
}

declare module '@huecord/json-storage' {
    export * from '#lib/json-storage'
}

declare module '@huecord/json-storage/types' {
    export * from '#lib/json-storage/types'
}

declare module '@huecord/modules/finders' {
    export * from '#lib/modules/finders'
}

declare module '@huecord/modules/finders/filters' {
    export * from '#lib/modules/finders/filters'
}

declare module '@huecord/modules/metro' {
    export * from '#lib/modules/metro'
}

declare module '@huecord/modules/native' {
    export * from '#lib/modules/native'
}

declare module '@huecord/modules/native/app' {
    export * from '#lib/modules/native/app'
}

declare module '@huecord/modules/native/fs' {
    export * from '#lib/modules/native/fs'
}

declare module '@huecord/modules/types' {
    export * from '#lib/modules/types'
}

declare module '@huecord/patcher' {
    export * from '#lib/patcher'
}

declare module '@huecord/patcher/types' {
    export * from '#lib/patcher/types'
}

declare module '@huecord/plugins/constants' {
    export * from '#lib/plugins/constants'
}

declare module '@huecord/plugins/types' {
    export * from '#lib/plugins/types'
}

declare module '@huecord/plugins/utils' {
    export * from '#lib/plugins/utils'
}

declare module '@huecord/react' {
    export * from '#lib/react'
}

declare module '@huecord/react/jsx-runtime' {
    export * from '#lib/react/jsx-runtime'
}

declare module '@huecord/react/native' {
    export * from '#lib/react/native'
}

declare module '@huecord/react/types' {
    export * from '#lib/react/types'
}

declare module '@huecord/utils/callback' {
    export * from '#lib/utils/callback'
}

declare module '@huecord/utils/discord' {
    export * from '#lib/utils/discord'
}

declare module '@huecord/utils/error' {
    export * from '#lib/utils/error'
}

declare module '@huecord/utils/modules/lazy' {
    export * from '#lib/utils/modules/lazy'
}

declare module '@huecord/utils/object' {
    export * from '#lib/utils/object'
}

declare module '@huecord/utils/promise' {
    export * from '#lib/utils/promise'
}

declare module '@huecord/utils/proxy' {
    export * from '#lib/utils/proxy'
}

declare module '@huecord/utils/react' {
    export * from '#lib/utils/react'
}

declare module '@huecord/utils/tree' {
    export * from '#lib/utils/tree'
}

declare module '@huecord/utils/types' {
    export * from '#lib/utils/types'
}
