import { a as AnyObject } from "../../types-CQfx9DeO.js";
import { JsonStorage, JsonStorageOptions } from "../json-storage.js";
//#region lib/json-storage/src/types.d.ts
declare module '@huecord/plugins/types' {
  interface UnscopedPreInitPluginApi {
    jsonStorage: typeof import('#lib/json-storage');
  }
  interface PluginApiExtensionsOptions {
    jsonStorage?: AnyObject;
  }
  interface PluginOptions<O extends PluginApiExtensionsOptions> {
    jsonStorage?: JsonStorageOptions<NonNullable<O['jsonStorage']>> & {
      file?: string;
    };
  }
  interface InitPluginApi<O extends PluginApiExtensionsOptions> {
    jsonStorage: JsonStorage<NonNullable<O['jsonStorage']>>;
  }
}