import { r as Metro } from "./types-CQfx9DeO.js";
import { a as PluginApiExtensionsOptions, b as UnscopedPreInitPluginApi, p as PluginOptions, v as UnscopedInitPluginApi, y as UnscopedPluginApi } from "./types-CUCbrD_9.js";
import { ImageProps, ScrollViewProps, TextProps, ViewProps } from "react-native";
//#region types/globals.d.ts
declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      RCTView: ViewProps;
      RCTImage: ImageProps;
      RCTScrollView: ScrollViewProps;
      RCTText: TextProps;
    }
  }
}
declare global {
  function setTimeout(cb: (...args: unknown[]) => unknown, timeout?: number): number;
  function gc(): void;
  interface HermesInternalObject {
    getRuntimeProperties(): Record<string, string>;
    // biome-ignore lint/complexity/noBannedTypes: You can pass any function here
    getFunctionLocation(fn: Function): {
      fileName: string;
      lineNumber: number;
      columnNumber: number;
      segmentID: number;
      virtualOffset: number;
      isNative: boolean;
    };
  }
}
declare global {
  interface Promise<T> {
    _h: 0 | 1 | 2;
    _j: any;
  }
  type HermesPromiseRejectionHandler = (promise: Promise<any>, error: any) => void;
  interface PromiseConstructor {
    _m: HermesPromiseRejectionHandler;
  }
}
declare global {
  var __REACT_DEVTOOLS_GLOBAL_HOOK__: unknown | undefined;
  var __REACT_DEVTOOLS__: {
    version: number;
    exports: {
      connectToDevTools(opts: {
        host?: string;
        port?: number;
        websocket?: WebSocket;
      }): void;
    };
  } | undefined;
}
declare global {
  var __METRO_GLOBAL_PREFIX__: '';
  var __d: Metro.DefineFn;
  var __r: Metro.Require;
  var __c: Metro.ClearFn;
  var __registerSegment: Metro.RegisterSegmentFn;
}
declare global {
  var nativeModuleProxy: Record<string, unknown>;
  var __turboModuleProxy: ((name: string) => unknown) | undefined;
  function nativeLoggingHook(str: string, level: number): void;
  function RN$registerCallableModule(name: string, moduleProvider: () => object): void;
  function alert(message: unknown): void;
  function queueMicrotask(cb: () => void): void;
  var nativePerformanceNow: typeof performance.now;
  var performance: {
    now(): number;
  };
}
//#endregion
//#region types/globals.consumers.d.ts
declare global {
  export function plugin<O extends PluginApiExtensionsOptions>(options: PluginOptions<O>): PluginOptions<O>;
  export const huecord: UnscopedPreInitPluginApi | UnscopedInitPluginApi | UnscopedPluginApi;
}