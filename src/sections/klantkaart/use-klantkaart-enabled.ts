import { useEffect, useSyncExternalStore } from 'react';

import { fetchSummary } from './api';

// ----------------------------------------------------------------------

// One probe per login session; the result only decides whether the menu item shows.
let enabled = false;
let probedToken: string | null = null;
const listeners = new Set<() => void>();

export function setKlantkaartEnabled(value: boolean) {
  if (value === enabled) return;
  enabled = value;
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export function useKlantkaartEnabled() {
  const value = useSyncExternalStore(subscribe, () => enabled);

  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    if (!token || token === probedToken) return;
    probedToken = token;

    fetchSummary()
      .then((summary) => setKlantkaartEnabled(!!summary))
      .catch(() => setKlantkaartEnabled(false));
  });

  return value;
}
