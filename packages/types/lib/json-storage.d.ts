import { a as AnyObject, c as If, o as DeepPartial } from "../types-CQfx9DeO.js";
//#region lib/json-storage/src/index.d.ts
export declare const pluginStoragePathFor: (id: string, file?: string) => string;
export type JsonStorageSubscription<T extends AnyObject = AnyObject> = (update: DeepPartial<T>, mode: (typeof JsonStorageUpdateMode)[keyof typeof JsonStorageUpdateMode]) => void;
export declare const JsonStorageUpdateMode: {
  readonly Merge: 0;
  readonly Replace: 1;
  readonly Load: 2;
};
export declare function JsonStorage<T extends AnyObject>(this: JsonStorage<T>, path: string, options?: JsonStorageOptions<T>): void;
export declare function getJsonStorage<T extends AnyObject = AnyObject>(path: string, options?: JsonStorageOptions<T>): JsonStorage<T>;
export interface JsonStorageOptions<T extends AnyObject = AnyObject> {
  default?: T;
  load?: boolean;
}
export type UseJsonStorageFilter<T extends AnyObject = AnyObject> = (...params: Parameters<JsonStorageSubscription<T>>) => any;
export interface JsonStorage<T extends AnyObject> {
  loaded: boolean;
  cache?: T | AnyObject;
  use(filter?: UseJsonStorageFilter<T>): T | undefined;
  subscribe(callback: JsonStorageSubscription<T>): () => void;
  get(): Promise<T>;
  set(value: DeepPartial<T>): Promise<void>;
  set<Replace extends boolean>(value: If<Replace, T, DeepPartial<T>>, replace: Replace): Promise<void>;
  exists(): Promise<boolean>;
  delete(): Promise<boolean>;
}
//#endregion