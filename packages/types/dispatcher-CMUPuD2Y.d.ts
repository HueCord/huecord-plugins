import { y as DiscordModules } from "./types-CQfx9DeO.js";
//#region lib/discord/src/flux/dispatcher.d.ts
type FluxEventDispatchPatch<T extends object = object> = (payload: DiscordModules.Flux.DispatcherPayload & T) => (DiscordModules.Flux.DispatcherPayload & T) | undefined | void;
declare function onAnyFluxEventDispatched(patch: FluxEventDispatchPatch): () => void;
declare function onFluxEventDispatched<T extends object = object>(type: DiscordModules.Flux.DispatcherPayload['type'], patch: FluxEventDispatchPatch<T>): () => void;
//#endregion
export { onAnyFluxEventDispatched as n, onFluxEventDispatched as r, FluxEventDispatchPatch as t };