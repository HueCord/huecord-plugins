import { U as index_d_exports } from "./types-CQfx9DeO.js";
import { i as react_navigation_d_exports } from "./react-navigation-C0E6Cr3d.js";
import { a as utils_d_exports$1, c as index_d_exports$1 } from "./utils-j_s59JbK.js";
import { t as PluginApiComponents } from "./types-CzazL0wU.js";
import { s as actions_d_exports } from "./actions-Hu3H1rx0.js";
import { t as app_start_performance_d_exports } from "./app-start-performance-BRDrlbgl.js";
import { r as constants_d_exports } from "./constants-mWsJpM3K.js";
import { r as flux_d_exports } from "./flux-KHEzKJ7-.js";
import { t as import_tracker_d_exports } from "./import-tracker-D-TNXUAW.js";
import { r as logger_d_exports } from "./logger-B5zrB7dr.js";
import { r as tokens_d_exports } from "./tokens-BfLlg_6O.js";
import { n as utils_d_exports$2 } from "./utils-tghpF9zq.js";
import { i as design_d_exports } from "./design-B7QKXSq2.js";
import { t as index_d_exports$2 } from "./index-DmuoqyL0.js";
import { t as index_d_exports$3 } from "./index-3JAwwev9.js";
import { n as main_tabs_v2_d_exports } from "./main_tabs_v2-NT-UEEvf.js";
import { a as index_d_exports$4 } from "./index-BpL5LgXa.js";
import { n as renderer_d_exports } from "./renderer-DRsQRgX8.js";
import { s as native_d_exports } from "./native-CuszNqva.js";
import { t as finders_d_exports } from "./finders-BSl4ugtL.js";
import { n as subscriptions_d_exports } from "./subscriptions-BbhtaroZ.js";
import { t as browserify_d_exports } from "./browserify-DJ5AyWx4.js";
import { n as gorhom_d_exports } from "./gorhom-KnPvpOlY.js";
import { n as react_native_clipboard_d_exports } from "./react-native-clipboard-C-xVcySM.js";
import { n as react_native_community_d_exports } from "./react-native-community-D0jSJ8Ha.js";
import { n as react_native_safe_area_context_d_exports } from "./react-native-safe-area-context-DULPjWwC.js";
import { n as shopify_d_exports } from "./shopify-Bvy25Ylf.js";
import { n as zustand_d_exports } from "./zustand-BaXQPaW1.js";
import { u as index_d_exports$5 } from "./index-DG0qZJIZ.js";
import { t as app_d_exports } from "./app-DWqDdcLD.js";
import { i as fs_d_exports } from "./fs-OJ3JngQ_.js";
import { t as constants_d_exports$1 } from "./constants-BNWOrw6O.js";
import { s as index_d_exports$6 } from "./index-BsNrrJeC.js";
import { t as index_d_exports$7 } from "./index-BAG7xmyw.js";
import { FunctionComponent } from "react";
import * as PluginApiReact_ from "#lib/react";
//#region lib/plugins/src/apis/discord.d.ts
interface PreInitPluginApiDiscord {
  actions: PluginApiDiscord.Actions;
  common: PreInitPluginApiDiscordCommon;
  design: PluginApiDiscord.Design;
  flux: PluginApiDiscord.Flux;
  modules: PluginApiDiscord.Modules;
  native: PluginApiDiscord.Native;
  utils: PluginApiDiscord.Utils;
}
interface InitPluginApiDiscord extends PreInitPluginApiDiscord {
  common: InitPluginApiDiscordCommon;
}
interface PreInitPluginApiDiscordCommon {
  appStartPerformance: typeof app_start_performance_d_exports;
  importTracker: typeof import_tracker_d_exports;
  utils: typeof utils_d_exports$2;
  constants: unknown;
  flux: unknown;
  logger: unknown;
  tokens: unknown;
}
interface InitPluginApiDiscordCommon extends PreInitPluginApiDiscordCommon {
  constants: typeof constants_d_exports;
  flux: typeof flux_d_exports;
  logger: typeof logger_d_exports;
  tokens: typeof tokens_d_exports;
}
type PluginApiDiscord = PreInitPluginApiDiscord | InitPluginApiDiscord;
declare namespace PluginApiDiscord {
  type Actions = typeof actions_d_exports;
  type Common = PreInitPluginApiDiscordCommon | InitPluginApiDiscordCommon;
  type Design = typeof design_d_exports;
  type Flux = typeof index_d_exports$3;
  type Native = typeof native_d_exports;
  interface Utils {
    modules: {
      finders: typeof finders_d_exports;
      metro: {
        subscriptions: typeof subscriptions_d_exports;
      };
    };
  }
  interface Modules {
    mainTabsV2: typeof main_tabs_v2_d_exports;
    settings: typeof index_d_exports$4 & {
      renderer: typeof renderer_d_exports;
    };
  }
}
//#endregion
//#region lib/plugins/src/apis/externals.d.ts
interface PluginApiExternals {
  Browserify: typeof browserify_d_exports;
  Gorhom: typeof gorhom_d_exports;
  ReactNativeClipboard: typeof react_native_clipboard_d_exports;
  ReactNativeCommunity: typeof react_native_community_d_exports;
  ReactNativeSafeAreaContext: typeof react_native_safe_area_context_d_exports;
  ReactNavigation: typeof react_navigation_d_exports;
  Shopify: typeof shopify_d_exports;
  Zustand: typeof zustand_d_exports;
}
//#endregion
//#region lib/plugins/src/apis/modules.d.ts
interface PluginApiModules {
  finders: PluginApiModulesFinders;
  metro: PluginApiModulesMetro;
  native: PluginApiModulesNative;
}
type PluginApiModulesNative = typeof index_d_exports$5 & {
  app: typeof app_d_exports;
  fs: typeof fs_d_exports;
};
type PluginApiModulesMetro = typeof utils_d_exports$1 & typeof index_d_exports$1;
type PluginApiModulesFinders = typeof index_d_exports$2 & {
  filters: typeof index_d_exports;
};
declare namespace utils_d_exports {
  export { PluginContributor, PluginContributorInput, PluginContributorLink, formatPluginContributor, formatVersion, getPluginContributorName, parsePluginContributor };
}
declare const formatVersion: (version: PluginVersion) => string;
interface PluginContributor {
  name: string;
  ids: string[];
  links: PluginContributorLink[];
}
interface PluginContributorLink {
  url: string;
  label?: string;
}
interface PluginContributorInput {
  name: string;
  id?: string;
  links?: {
    url: string;
    title?: string;
  }[];
}
declare function formatPluginContributor(contributor: PluginContributorInput | string): string;
declare function parsePluginContributor(contributor: string): PluginContributor | null;
declare const getPluginContributorName: (contributor: string) => string;
//#endregion
//#region lib/plugins/src/apis/plugins.d.ts
interface PluginApiPlugins {
  utils: typeof utils_d_exports;
  constants: typeof constants_d_exports$1;
}
//#endregion
//#region lib/plugins/src/apis/react.d.ts
type PluginApiReact = typeof PluginApiReact_ & {
  jsxRuntime: typeof index_d_exports$6;
  native: typeof index_d_exports$7;
};
//#endregion
//#region lib/plugins/src/types.d.ts
interface PluginApiExtensionsOptions {}
interface UnscopedPreInitPluginApi<O extends PluginApiExtensionsOptions = PluginApiExtensionsOptions> {
  modules: PluginApiModules;
  patcher: typeof import('#lib/patcher');
  plugins: PluginApiPlugins;
  react: PluginApiReact;
  assets: typeof import('#lib/assets');
  externals: PluginApiExternals;
  components: unknown;
  discord: PreInitPluginApiDiscord;
}
interface UnscopedInitPluginApi<O extends PluginApiExtensionsOptions = PluginApiExtensionsOptions> extends UnscopedPreInitPluginApi<O> {
  components: PluginApiComponents;
  discord: InitPluginApiDiscord;
}
interface UnscopedPluginApi<O extends PluginApiExtensionsOptions = PluginApiExtensionsOptions> extends UnscopedInitPluginApi<O> {}
type PluginCleanup = () => any;
type PluginCleanupApi = (...fns: PluginCleanup[]) => void;
type PluginDecorateApi<O extends PluginApiExtensionsOptions = PluginApiExtensionsOptions, S extends keyof PluginApiInLifecycleMap<O> = keyof PluginApiInLifecycleMap<O>> = (decorator: PluginApiDecorator<O, S>) => void | (() => unknown);
type PluginApiDecorator<O extends PluginApiExtensionsOptions = PluginApiExtensionsOptions, S extends keyof PluginApiInLifecycleMap<O> = keyof PluginApiInLifecycleMap<O>> = (plugin: Plugin<O, S>, options: O) => void;
interface PreInitPluginApi<O extends PluginApiExtensionsOptions = PluginApiExtensionsOptions> {
  decorate: PluginDecorateApi<O, 'PreInit'>;
  unscoped: UnscopedPreInitPluginApi;
  cleanup: PluginCleanupApi;
  plugin: Plugin<O, 'PreInit'>;
}
interface InitPluginApi<O extends PluginApiExtensionsOptions = PluginApiExtensionsOptions> extends PreInitPluginApi<O> {
  decorate: PluginDecorateApi<O, 'Init'>;
  unscoped: UnscopedInitPluginApi;
  plugin: Plugin<O, 'Init'>;
}
interface PluginApi<O extends PluginApiExtensionsOptions = PluginApiExtensionsOptions> extends InitPluginApi<O> {
  decorate: PluginDecorateApi<O, 'Start'>;
  unscoped: UnscopedPluginApi;
  plugin: Plugin<O, 'Start'>;
}
interface PluginManifest {
  format: number;
  id: string;
  name: string;
  author: string;
  contributors?: string[];
  description: string;
  icon?: string;
  dependencies?: Record<string, PluginDependencyConstraint>;
  version: PluginVersion;
}
interface PluginVersion {
  nums: number[];
  label?: string;
}
interface PluginDependencyConstraint {
  version?: string;
  optional?: boolean;
}
interface PluginOptions<O extends PluginApiExtensionsOptions = PluginApiExtensionsOptions> extends PluginLifecycles<O> {
  SettingsComponent?: PluginSettingsComponent<O>;
}
type PluginOptionsFactory<O extends PluginApiExtensionsOptions = PluginApiExtensionsOptions> = () => PluginOptions<O>;
interface PluginLifecycles<O extends PluginApiExtensionsOptions = PluginApiExtensionsOptions> {
  preInit?: (this: Plugin<O, 'PreInit'>, api: PreInitPluginApi<O>) => any;
  init?: (this: Plugin<O, 'Init'>, api: InitPluginApi<O>) => any;
  start?: (this: Plugin<O, 'Start'>, api: PluginApi<O>) => any;
  stop?: (this: Plugin<O, 'Start'>, api: PluginApi<O>) => any;
}
interface Plugin<O extends PluginApiExtensionsOptions = PluginApiExtensionsOptions, S extends keyof PluginApiInLifecycleMap<O> = keyof PluginApiInLifecycleMap<O>> {
  manifest: PluginManifest;
  lifecycles: PluginLifecycles<O>;
  startedLate: boolean;
  errors: readonly unknown[];
  reportError(e: unknown): void;
  SettingsComponent?: PluginSettingsComponent<O>;
  disable(this: Plugin<O, S>): Promise<void>;
  stop(this: Plugin<O, S>): Promise<void>;
  requireReload(this: Plugin<O, S>): void;
  api: PluginApiInLifecycleMap<O>[S];
}
type PluginApiInLifecycleMap<O extends PluginApiExtensionsOptions = PluginApiExtensionsOptions> = {
  Register: undefined;
  PreInit: PreInitPluginApi<O>;
  Init: InitPluginApi<O>;
  Start: PluginApi<O>;
};
interface PluginSettingsComponent<O extends PluginApiExtensionsOptions = PluginApiExtensionsOptions> extends FunctionComponent<{
  api: PluginApi<O>;
}> {}
declare module '@huecord/modules/native' {
  interface NativeMethods {
    'huecord.plugins.getConstants': [[], {
      storageRootPath: string;
      distRootPath: string;
      defaultsOnlySlot: string;
    }];
  }
}
//#endregion
export { PluginContributorLink as C, parsePluginContributor as D, getPluginContributorName as E, PluginContributorInput as S, formatVersion as T, PreInitPluginApi as _, PluginApiExtensionsOptions as a, UnscopedPreInitPluginApi as b, PluginCleanupApi as c, PluginLifecycles as d, PluginManifest as f, PluginVersion as g, PluginSettingsComponent as h, PluginApiDecorator as i, PluginDecorateApi as l, PluginOptionsFactory as m, Plugin as n, PluginApiInLifecycleMap as o, PluginOptions as p, PluginApi as r, PluginCleanup as s, InitPluginApi as t, PluginDependencyConstraint as u, UnscopedInitPluginApi as v, formatPluginContributor as w, PluginContributor as x, UnscopedPluginApi as y };