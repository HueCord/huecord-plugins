import { y as DiscordModules } from "./types-CQfx9DeO.js";
import { S as PluginContributorInput, a as PluginApiExtensionsOptions, b as UnscopedPreInitPluginApi, f as PluginManifest, g as PluginVersion, m as PluginOptionsFactory, n as Plugin, p as PluginOptions, s as PluginCleanup, v as UnscopedInitPluginApi, y as UnscopedPluginApi } from "./types-CUCbrD_9.js";
import { i as MethodResult, n as MethodArgs, r as MethodName } from "./index-DG0qZJIZ.js";
declare namespace index_d_exports$1 {
  export { guardIndexInitialized, pUnscopedApi, spreadDescriptors };
}
declare const pUnscopedApi: UnscopedPreInitPluginApi | UnscopedInitPluginApi | UnscopedPluginApi;
declare function guardIndexInitialized(name: string): void;
declare function spreadDescriptors<T extends object, U extends object>(from: T, to: U): T & U;
//#endregion
//#region lib/plugins/src/_internal/constants.d.ts
declare const storageRootPath: string, distRootPath: string, defaultsOnlySlot: string;
declare const InternalPluginVersion: PluginVersion;
declare const MaxStopWaitTime = 5000;
declare const PluginStatus: {
  PreIniting: number;
  PreInited: number;
  Initing: number;
  Inited: number;
  Starting: number;
  Started: number;
  Stopping: number;
};
declare const PluginFlags: {
  Enabled: number;
  RequiredByUser: number;
  PendingReload: number;
  StartedLate: number;
  PendingUpdate: number;
  Failed: number;
};
declare const PluginApiLevel: {
  readonly None: 0;
  readonly PreInit: 1;
  readonly Init: 2;
  readonly Start: 3;
};
declare const InternalPluginFlags: {
  Internal: number;
  Essential: number;
  API: number;
};
//#endregion
//#region lib/plugins/src/_internal/errors.d.ts
interface PluginSystemErrorPayload {
  code: string;
  message: string;
  stack?: string | null;
  details?: Record<string, unknown>;
}
declare const PluginErrorCodes: {
  readonly ManifestInvalid: 'MANIFEST_INVALID';
  readonly DependencyMissing: 'DEPENDENCY_MISSING';
  readonly DependencyUnsatisfied: 'DEPENDENCY_UNSATISFIED';
  readonly DependencyFailed: 'DEPENDENCY_FAILED';
  readonly DependencyCycle: 'DEPENDENCY_CYCLE';
  readonly LoadFailed: 'LOAD_FAILED';
  readonly PluginError: 'PLUGIN_ERROR';
  readonly InstallInvalidZip: 'INSTALL_INVALID_ZIP';
  readonly InstallVerifyFailed: 'INSTALL_VERIFY_FAILED';
  readonly InstallMismatch: 'INSTALL_MISMATCH';
  readonly InstallFailed: 'INSTALL_FAILED';
  readonly InvalidArgument: 'INVALID_ARGUMENT';
  readonly NotFound: 'NOT_FOUND';
  readonly NotAllowed: 'NOT_ALLOWED';
  readonly DependenciesUnsatisfied: 'DEPENDENCIES_UNSATISFIED';
  readonly ResolveFailed: 'RESOLVE_FAILED';
  readonly StorageFailed: 'STORAGE_FAILED';
  readonly Unknown: 'UNKNOWN';
};
declare function isPluginSystemErrorPayload(e: unknown): e is PluginSystemErrorPayload;
declare function toPluginSystemErrorPayload(e: unknown): PluginSystemErrorPayload;
declare function formatPluginSystemErrorPayload(e: unknown): string;
declare class PluginError extends Error implements PluginSystemErrorPayload {
  code: string;
  details?: Record<string, unknown>;
  constructor(error: PluginSystemErrorPayload);
}
declare class PluginSystemError extends PluginError {
  constructor(error: PluginSystemErrorPayload);
}
//#endregion
//#region lib/plugins/src/_internal/types.d.ts
type AnyPlugin = Plugin<any, any>;
type InternalPluginManifest = Omit<PluginManifest, 'version' | 'format' | 'dependencies' | 'author' | 'contributors'> & Partial<Pick<PluginManifest, 'format' | 'dependencies'>> & {
  author: PluginContributorInput | string;
  contributors?: (PluginContributorInput | string)[];
  version?: PluginManifest['version'] | string;
} & InternalPluginManifestExtras;
interface InternalPluginManifestExtras {
  defaultSource?: {
    repo: string;
    channel?: string;
    held?: boolean;
  } | boolean;
  essential?: boolean;
  enabledByDefault?: boolean | 'dev' | (string & {});
  api?: boolean;
  build?: {
    devOnly?: boolean;
  };
}
interface InternalPluginMeta {
  attached: boolean;
  handleError: (e: unknown) => Promise<void>;
  promises: Promise<void>[];
  cleanups: PluginCleanup[];
  iflags: number;
  apiLevel: number;
  unsatisfiedOptionalDependencies: ReadonlySet<string>;
  linkedDependencies: Set<string>;
  options: PluginOptions<any>;
  optionsFactory?: PluginOptionsFactory<any>;
  status: number;
  readonly flags: number;
  nativeErrors: readonly PluginSystemErrorPayload[];
  source?: PluginSource | null;
  hasStub?: boolean;
  pendingVersion?: string;
}
interface PluginSource {
  repo: string | null;
  channel: string;
  held: boolean;
}
interface PluginInstallReadyEvent {
  token: string;
  manifest: {
    id: string;
    name: string;
    description: string;
    author: string;
    version: string;
    icon?: string | null;
  };
  replaces: string | null;
}
type PluginInstallEvent = {
  error: false;
  manifest: PluginManifest;
  updated: boolean;
  pending: false;
} | {
  error: false;
  pending: true;
  id: string;
  version: string;
} | {
  error: PluginSystemErrorPayload;
};
interface DependencyProblem {
  id: PluginManifest['id'];
  required: string;
  installed: string | null;
  enabled: boolean;
}
interface PluginStateObject {
  enabled?: boolean;
  pendingReload?: boolean;
  startedLate?: boolean;
  requiredByUser?: boolean;
}
interface PluginSlotStates {
  [slot: string]: {
    [id: PluginManifest['id']]: PluginStateObject;
  };
}
//#endregion
//#region lib/plugins/src/_internal/dependencies.d.ts
declare function getPluginDependencies(plugin: AnyPlugin, throwOnMissing?: boolean): AnyPlugin[];
declare function getMissingPluginDependencies(plugin: AnyPlugin): string[];
declare function getPluginDependents(plugin: AnyPlugin, includeOptionals?: boolean): AnyPlugin[];
declare function getLinkedDependents(plugin: AnyPlugin): AnyPlugin[];
declare function getLinkedOptionalDependents(plugin: AnyPlugin): AnyPlugin[];
declare function getUnsatisfiedPluginDependencies(plugin: AnyPlugin): string[];
declare function getUnusedPluginDependencies(plugin: AnyPlugin): AnyPlugin[];
declare function getRelinkableDependents(plugin: AnyPlugin): AnyPlugin[];
//#endregion
//#region lib/plugins/src/_internal/emitter.d.ts
declare const pEmitter: DiscordModules.Utils.TypedEventEmitter<{
  register: [AnyPlugin, PluginOptions<any>, update?: true];
  unregister: [AnyPlugin];
  stateUpdate: [AnyPlugin];
  statusUpdate: [AnyPlugin];
  metadataUpdate: [AnyPlugin];
  install: [PluginInstallEvent];
  installReady: [PluginInstallReadyEvent];
}>;
declare namespace external_plugins_d_exports {
  export { confirmInstallFile, registerExternalPlugin, registerExternalPlugins, resyncPluginSources, setUpdatesPaused, uninstallExternalPlugin };
}
interface ExternalPlugin {
  manifest: PluginManifest;
  script?: string;
  internal?: boolean;
  essential?: boolean;
  enabledByDefault?: boolean;
  api?: boolean;
  failed?: boolean;
  source?: PluginSource | null;
  hasStub?: boolean;
  unsatisfiedOptionalDependencies?: string[];
  errors?: PluginSystemErrorPayload[];
}
declare function registerExternalPlugins(): void;
declare function registerExternalPlugin(external: ExternalPlugin): string | undefined;
declare function setUpdatesPaused(plugin: AnyPlugin, paused: boolean): Promise<void>;
declare function uninstallExternalPlugin(plugin: AnyPlugin): Promise<void>;
declare function resyncPluginSources(): Promise<void>;
declare function confirmInstallFile(token: string, accepted: boolean): Promise<{
  result: 'installed' | 'pending' | 'cancelled';
}>;
declare module '@huecord/modules/native' {
  interface NativeMethods {
    'huecord.plugins.list': [[], ExternalPlugin[] | null];
    'huecord.plugins.uninstall': [[string], {
      restored: ExternalPlugin | null;
    }];
    'huecord.plugins.installFile': [[], null];
    'huecord.plugins.confirmInstallFile': [[token: string, accepted: boolean], {
      result: 'installed' | 'pending' | 'cancelled';
    }];
  }
}
//#endregion
//#region lib/plugins/src/_internal/lifecycles.d.ts
declare function handlePluginError(e: unknown, plugin: AnyPlugin, critical: boolean): Promise<void>;
declare function disablePluginInActiveSlot(plugin: AnyPlugin): Promise<void>;
declare function enablePluginInActiveSlot(plugin: AnyPlugin, requiredByUser: boolean): Promise<void>;
declare function runPluginLate(plugin: AnyPlugin): Promise<void>;
declare function preInitPlugin(plugin: AnyPlugin): Promise<void>;
declare function initPlugin(plugin: AnyPlugin): Promise<void>;
declare function startPlugin(plugin: AnyPlugin): Promise<void>;
declare function stopPlugin(plugin: AnyPlugin, stopNative?: boolean): Promise<void>;
//#endregion
//#region lib/plugins/src/_internal/native.d.ts
declare function callPluginSystemMethod<N extends MethodName>(name: N, args: MethodArgs<N>): Promise<MethodResult<N>>;
declare function callPluginSystemMethodSync<N extends MethodName>(name: N, args: MethodArgs<N>): MethodResult<N>;
//#endregion
//#region lib/plugins/src/_internal/predicates.d.ts
declare function isPluginEnabled(plugin: AnyPlugin): boolean;
declare function isPluginStartedLate(plugin: AnyPlugin): boolean;
declare function isPluginEssential({ iflags }: InternalPluginMeta): boolean;
declare function isPluginInternal({ iflags }: InternalPluginMeta): boolean;
declare function hasPluginStub({ hasStub }: InternalPluginMeta): boolean;
declare function isPluginErrored(plugin: AnyPlugin): boolean;
declare function isPluginStarted(plugin: AnyPlugin): boolean;
declare function isPluginStopped(plugin: AnyPlugin): boolean;
declare function isPluginPendingReload(plugin: AnyPlugin): boolean;
declare function isPluginPendingUpdate(plugin: AnyPlugin): boolean;
declare function isPluginFailed(plugin: AnyPlugin): boolean;
declare function isPluginAttached(plugin: AnyPlugin): boolean;
declare function requirePluginStartableState(plugin: AnyPlugin): void;
declare function isPluginStartable(plugin: AnyPlugin): boolean;
//#endregion
//#region lib/plugins/src/_internal/registry.d.ts
declare const pList: Map<string, AnyPlugin>;
declare function registerPlugin<O extends PluginApiExtensionsOptions>(manifest: PluginManifest, options: PluginOptions<O> | PluginOptionsFactory<O>, defflags: number): string;
declare function registerInternalPlugin<O extends PluginApiExtensionsOptions>(manifest: InternalPluginManifest, options: PluginOptions<O> | PluginOptionsFactory<O>, defflags?: number, iflags?: number): string;
declare function registerInternalManifest(manifest: InternalPluginManifest): string;
declare function unregisterPlugin(plugin: AnyPlugin, keepFlags?: boolean): void;
declare function getInternalPluginMeta(plugin: AnyPlugin): InternalPluginMeta;
//#endregion
//#region lib/plugins/src/_internal/state.d.ts
declare const ActiveSlot: string;
declare const BootSlot: string;
declare const isDefaultsOnlyBoot: boolean;
declare function isPluginEnabledInActiveSlot(plugin: AnyPlugin): boolean;
declare function isPluginRequiredByUserInActiveSlot(plugin: AnyPlugin): boolean;
declare function isPluginEnabledByDefault(plugin: AnyPlugin): boolean;
declare function pluginStateToFlags(state: PluginStateObject): number;
declare function flagsToPluginState(flags: number): PluginStateObject;
declare function adoptSlotFlags(slot: string, id: PluginManifest['id'], flags: number): void;
declare function addPluginFlags(plugin: AnyPlugin, flags: number): void;
declare function adoptPluginFlags(plugin: AnyPlugin, flags: number): void;
declare function writePluginEnabledState(plugin: AnyPlugin, enabled: boolean, requiredByUser: boolean): Promise<void>;
declare function deleteStorageForPlugin(plugin: Plugin<any, any>): Promise<void>;
declare function setActiveSlot(slot: string, oneShot?: boolean): void;
declare function requestNextBootDefaultsOnly(): void;
declare module '@huecord/modules/native' {
  interface NativeMethods {
    'huecord.plugins.restart': [[id: PluginManifest['id']], null];
    'huecord.plugins.stop': [[id: PluginManifest['id']], null];
    'huecord.plugins.states.read': [[], PluginSlotStates];
    'huecord.plugins.states.getSlots': [[], {
      active: string;
      oneShot?: string;
      slots: string[];
    }];
    'huecord.plugins.states.setActiveSlot': [[slot: string, oneShot?: boolean], null];
    'huecord.plugins.setEnabled': [[id: PluginManifest['id'], enabled: boolean, requiredByUser: boolean], null];
    'huecord.plugins.states.update': [[slot: string, id: PluginManifest['id'], state: PluginStateObject], PluginStateObject];
  }
}
declare namespace index_d_exports {
  export { ActiveSlot, AnyPlugin, BootSlot, DependencyProblem, InternalPluginFlags, InternalPluginManifest, InternalPluginManifestExtras, InternalPluginMeta, InternalPluginVersion, MaxStopWaitTime, PluginApiLevel, PluginError, PluginErrorCodes, PluginFlags, PluginInstallEvent, PluginInstallReadyEvent, PluginSlotStates, PluginSource, PluginStateObject, PluginStatus, PluginSystemError, PluginSystemErrorPayload, addPluginFlags, adoptPluginFlags, adoptSlotFlags, callPluginSystemMethod, callPluginSystemMethodSync, confirmInstallFile, defaultsOnlySlot, deleteStorageForPlugin, disablePluginInActiveSlot, distRootPath, enablePluginInActiveSlot, flagsToPluginState, formatPluginSystemErrorPayload, getInternalPluginMeta, getLinkedDependents, getLinkedOptionalDependents, getMissingPluginDependencies, getPluginDependencies, getPluginDependents, getRelinkableDependents, getUnsatisfiedPluginDependencies, getUnusedPluginDependencies, guardIndexInitialized, handlePluginError, hasPluginStub, initPlugin, isDefaultsOnlyBoot, isPluginAttached, isPluginEnabled, isPluginEnabledByDefault, isPluginEnabledInActiveSlot, isPluginErrored, isPluginEssential, isPluginFailed, isPluginInternal, isPluginPendingReload, isPluginPendingUpdate, isPluginRequiredByUserInActiveSlot, isPluginStartable, isPluginStarted, isPluginStartedLate, isPluginStopped, isPluginSystemErrorPayload, pEmitter, pList, pUnscopedApi, pluginStateToFlags, preInitPlugin, registerExternalPlugin, registerExternalPlugins, registerInternalManifest, registerInternalPlugin, registerPlugin, requestNextBootDefaultsOnly, requirePluginStartableState, resyncPluginSources, runPluginLate, setActiveSlot, setUpdatesPaused, spreadDescriptors, startPlugin, stopPlugin, storageRootPath, toPluginSystemErrorPayload, uninstallExternalPlugin, unregisterPlugin, writePluginEnabledState };
}
//#endregion
export { uninstallExternalPlugin as $, isPluginPendingReload as A, PluginFlags as At, enablePluginInActiveSlot as B, hasPluginStub as C, formatPluginSystemErrorPayload as Ct, isPluginEssential as D, InternalPluginVersion as Dt, isPluginErrored as E, InternalPluginFlags as Et, isPluginStopped as F, guardIndexInitialized as Ft, startPlugin as G, initPlugin as H, requirePluginStartableState as I, index_d_exports$1 as It, external_plugins_d_exports as J, stopPlugin as K, callPluginSystemMethod as L, pUnscopedApi as Lt, isPluginStartable as M, defaultsOnlySlot as Mt, isPluginStarted as N, distRootPath as Nt, isPluginFailed as O, MaxStopWaitTime as Ot, isPluginStartedLate as P, storageRootPath as Pt, setUpdatesPaused as Q, callPluginSystemMethodSync as R, spreadDescriptors as Rt, unregisterPlugin as S, PluginSystemErrorPayload as St, isPluginEnabled as T, toPluginSystemErrorPayload as Tt, preInitPlugin as U, handlePluginError as V, runPluginLate as W, registerExternalPlugins as X, registerExternalPlugin as Y, resyncPluginSources as Z, getInternalPluginMeta as _, PluginSource as _t, adoptPluginFlags as a, getPluginDependents as at, registerInternalPlugin as b, PluginErrorCodes as bt, flagsToPluginState as c, getUnusedPluginDependencies as ct, isPluginEnabledInActiveSlot as d, InternalPluginManifest as dt, pEmitter as et, isPluginRequiredByUserInActiveSlot as f, InternalPluginManifestExtras as ft, writePluginEnabledState as g, PluginSlotStates as gt, setActiveSlot as h, PluginInstallReadyEvent as ht, addPluginFlags as i, getPluginDependencies as it, isPluginPendingUpdate as j, PluginStatus as jt, isPluginInternal as k, PluginApiLevel as kt, isDefaultsOnlyBoot as l, AnyPlugin as lt, requestNextBootDefaultsOnly as m, PluginInstallEvent as mt, ActiveSlot as n, getLinkedOptionalDependents as nt, adoptSlotFlags as o, getRelinkableDependents as ot, pluginStateToFlags as p, InternalPluginMeta as pt, confirmInstallFile as q, BootSlot as r, getMissingPluginDependencies as rt, deleteStorageForPlugin as s, getUnsatisfiedPluginDependencies as st, index_d_exports as t, getLinkedDependents as tt, isPluginEnabledByDefault as u, DependencyProblem as ut, pList as v, PluginStateObject as vt, isPluginAttached as w, isPluginSystemErrorPayload as wt, registerPlugin as x, PluginSystemError as xt, registerInternalManifest as y, PluginError as yt, disablePluginInActiveSlot as z };