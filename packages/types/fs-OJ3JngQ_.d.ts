declare namespace fs_d_exports {
  export { deleteFileSync, exists, existsSync, getConstants, readFile, readFileSync, rm, rmSync, writeFile, writeFileSync };
}
declare function readFile(path: string): Promise<string>;
declare function writeFile(path: string, data: string): Promise<void>;
declare function exists(path: string): Promise<boolean>;
declare function rm(path: string): Promise<boolean>;
declare function existsSync(path: string): boolean;
declare function readFileSync(path: string): string;
declare function writeFileSync(path: string, data: string): void;
declare function rmSync(path: string): boolean;
declare function deleteFileSync(path: string): boolean;
declare function getConstants(): {
  data: string;
  files: string;
  cache: string;
};
declare module '@huecord/modules/native' {
  interface NativeMethods {
    'huecord.fs.getConstants': [[], {
      data: string;
      files: string;
      cache: string;
    }];
    'huecord.fs.read': [[path: string], string];
    'huecord.fs.write': [[path: string, data: string], void];
    'huecord.fs.exists': [[path: string], boolean];
    'huecord.fs.delete': [[path: string], boolean];
  }
}
//#endregion
export { getConstants as a, rm as c, writeFileSync as d, fs_d_exports as i, rmSync as l, exists as n, readFile as o, existsSync as r, readFileSync as s, deleteFileSync as t, writeFile as u };