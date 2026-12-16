import { _t as FilterScopes, it as Filter, ot as FilterGenerator, y as DiscordModules } from "./types-CQfx9DeO.js";
import { n as onAnyFluxEventDispatched, r as onFluxEventDispatched, t as FluxEventDispatchPatch } from "./dispatcher-CMUPuD2Y.js";
import { u as WaitForModulesUnsubscribeFunction } from "./index-DmuoqyL0.js";
//#region lib/discord/src/flux/stores.d.ts
declare const Stores: Record<string, DiscordModules.Flux.Store<object>>;
declare function getStore<T>(name: string, callback: (store: DiscordModules.Flux.Store<T>) => void): WaitForModulesUnsubscribeFunction;
type WithStore = FilterGenerator<<T>() => Filter<{
  Result: DiscordModules.Flux.Store<T>;
  Scopes: [typeof FilterScopes.Uninitialized, typeof FilterScopes.Initialized];
}>>;
declare const withStore: WithStore;
type WithStoreName = FilterGenerator<<T>(name: string) => Filter<{
  Result: DiscordModules.Flux.Store<T>;
  Scopes: [typeof FilterScopes.Initialized];
}>>;
declare const withStoreName: WithStoreName;
declare namespace index_d_exports {
  export { FluxEventDispatchPatch, Stores, WithStore, WithStoreName, getStore, onAnyFluxEventDispatched, onFluxEventDispatched, withStore, withStoreName };
}
//#endregion
export { getStore as a, WithStoreName as i, Stores as n, withStore as o, WithStore as r, withStoreName as s, index_d_exports as t };