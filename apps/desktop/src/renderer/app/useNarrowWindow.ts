import { useSyncExternalStore } from 'react';

/** Zooming in shrinks the layout width, so this is true at 200% zoom in a small window. */
const query = '(max-width: 719px)';

function subscribe(onChange: () => void): () => void {
  const media = window.matchMedia?.(query);
  media?.addEventListener('change', onChange);
  return () => media?.removeEventListener('change', onChange);
}

export function useNarrowWindow(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia?.(query).matches ?? false);
}
