import { useTheme } from 'next-themes';
import { useState, useSyncExternalStore } from 'react';
import { switchTheme } from '@/lib/theme-switch';

const subscribe = () => () => {};

/**
 * The room's light switch, for whichever one shows. `pressed` means the lights are on; it is undefined
 * until hydration, because the server can't know the visitor's choice. `tug` counts the pulls, so a cord
 * keyed by it swings again on each one.
 */
export function useLights() {
  const { resolvedTheme, setTheme } = useTheme();
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const [tug, setTug] = useState(0);
  const on = resolvedTheme === 'light';

  return {
    on,
    pressed: hydrated ? on : undefined,
    tug,
    /** The light spreads from the middle of `from`: the cord's knob, or the button in the top bar. */
    pull: (from: HTMLElement) => {
      setTug((n) => n + 1);
      switchTheme(on ? 'dark' : 'light', setTheme, from);
    },
  };
}
