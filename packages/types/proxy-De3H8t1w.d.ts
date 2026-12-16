declare namespace proxy_d_exports {
  export { DestructureOptions, DestructureResult, ProxifyOptions, destructure, isProxified, proxify, unproxify, withResolvedReads };
}
declare function isProxified(obj: object): boolean;
interface ProxifyOptions {
  hint?: object;
  cache?: boolean;
  bindMethods?: boolean;
}
declare function proxify<T>(signal: () => T, options?: ProxifyOptions): T;
declare function unproxify<T extends object>(proxified: T): T;
declare function withResolvedReads<T extends object>(target: T, pairs: { [K in keyof T]?: keyof T; }): T;
type DestructureOptions<T extends object> = { [K in keyof T]?: ProxifyOptions; };
type DestructureResult<T extends object> = { [K in keyof T]: T[K]; };
declare function destructure<T extends object, O extends DestructureOptions<T>>(proxified: T, options?: O): DestructureResult<T>;
//#endregion
export { isProxified as a, unproxify as c, destructure as i, withResolvedReads as l, DestructureResult as n, proxify as o, ProxifyOptions as r, proxy_d_exports as s, DestructureOptions as t };