export type InputAction = "accelerate" | "brake" | "left" | "right" | "drift" | "nitro";
export const controls: Record<InputAction, boolean> = {
  accelerate: false, brake: false, left: false, right: false, drift: false, nitro: false,
};
const inputSources = new Map<InputAction, Set<string>>();
/** Each held key/finger owns its input, so releasing boost cannot release a pedal. */
export function setControlSource(action: InputAction, source: string, pressed: boolean) {
  const sources = inputSources.get(action) ?? new Set<string>();
  if (pressed) sources.add(source); else sources.delete(source);
  inputSources.set(action, sources);
  controls[action] = sources.size > 0;
}
export function clearControls() {
  inputSources.clear();
  for (const key of Object.keys(controls) as InputAction[]) controls[key] = false;
}
