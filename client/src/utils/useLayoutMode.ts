import { useSyncExternalStore } from 'react';

export type LayoutMode = 'mobile' | 'lg' | 'xl';

const LG = '(min-width: 64rem)';
const XL = '(min-width: 80rem)';

function read(): LayoutMode {
  if (window.matchMedia(XL).matches) return 'xl';
  return window.matchMedia(LG).matches ? 'lg' : 'mobile';
}

function subscribe(onChange: () => void): () => void {
  const queries = [window.matchMedia(LG), window.matchMedia(XL)];
  queries.forEach((q) => q.addEventListener('change', onChange));
  return () => queries.forEach((q) => q.removeEventListener('change', onChange));
}

/** Current layout tier (Tailwind lg/xl), so only one layout is mounted at a time. */
export const useLayoutMode = (): LayoutMode => useSyncExternalStore(subscribe, read);
