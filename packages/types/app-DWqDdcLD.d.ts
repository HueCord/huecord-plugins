declare namespace app_d_exports {
  export { reloadApp };
}
declare function reloadApp(): void;
declare module '@huecord/modules/native' {
  interface NativeMethods {
    'huecord.app.reload': [[], null];
  }
}
export { reloadApp as n, app_d_exports as t };