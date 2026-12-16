import { b as UnpatchFunction, c as HookPriority, l as InsteadHook, n as AfterHook, r as BeforeHook, s as HookOptions, y as UnknownFunction } from "../types-Chhaj_JP.js";
//#region lib/patcher/src/hooks/after.d.ts
export declare function after<Parent extends Record<Key, UnknownFunction>, Key extends keyof Parent>(parent: Parent, key: Key, hook: AfterHook<Parent[Key]>, options?: HookOptions): UnpatchFunction;
//#endregion
//#region lib/patcher/src/hooks/before.d.ts
export declare function before<Parent extends Record<Key, UnknownFunction>, Key extends keyof Parent>(parent: Parent, key: Key, hook: BeforeHook<Parent[Key]>, options?: HookOptions): UnpatchFunction;
//#endregion
//#region lib/patcher/src/hooks/instead.d.ts
export declare function instead<Parent extends Record<Key, UnknownFunction>, Key extends keyof Parent>(parent: Parent, key: Key, hook: InsteadHook<Parent[Key]>, options?: HookOptions): UnpatchFunction;
//#endregion
export { type HookOptions, HookPriority };