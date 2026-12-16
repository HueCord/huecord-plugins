import { i as AnyFunction } from "./types-CQfx9DeO.js";
declare namespace index_d_exports {
  export { BridgeInfo, MethodArgs, MethodName, MethodResult, NativeMethods, callNativeMethod, callNativeMethodSync, getBridgeInfo, getNativeModule, registerJSMethod };
}
declare function getNativeModule<T>(name: string): T | null;
declare function callNativeMethod<N extends MethodName>(name: N, args: MethodArgs<N>): Promise<MethodResult<N>>;
declare function callNativeMethodSync<N extends MethodName>(name: N, args: MethodArgs<N>): MethodResult<N>;
declare function getBridgeInfo(): BridgeInfo | null;
declare const CallableReturnNativeMethodName: 'huecord.__callableReturn';
declare function registerJSMethod(name: string, method: AnyFunction): void;
interface BridgeInfo {
  name: string;
  version: number;
}
type MethodName = Extract<keyof NativeMethods, string>;
type MethodArgs<T extends MethodName> = NativeMethods[T][0];
type MethodResult<T extends MethodName> = NativeMethods[T][1];
interface NativeMethods {
  'huecord.info': [[], BridgeInfo];
  [CallableReturnNativeMethodName]: [[payload: object], void];
}
//#endregion
export { NativeMethods as a, getBridgeInfo as c, registerJSMethod as d, MethodResult as i, getNativeModule as l, MethodArgs as n, callNativeMethod as o, MethodName as r, callNativeMethodSync as s, BridgeInfo as t, index_d_exports as u };