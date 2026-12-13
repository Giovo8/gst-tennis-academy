'use client';

import { useEffect, useState } from 'react';
import { toastError } from '@/lib/toast';

/**
 * Carica una volta i dati di una tab della scheda utente (al primo montaggio).
 * `data` è null finché il caricamento non finisce; in caso di errore diventa il
 * valore `fallback`, così la tab mostra lo stato vuoto invece di girare a vuoto.
 */
export function useActivityData<T>(load: () => Promise<T>, fallback: T, key: string): T | null {
  const [data, setData] = useState<T | null>(null);

  useEffect(() => {
    let cancelled = false;
    load()
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((error) => {
        toastError(error, 'Caricamento non riuscito');
        if (!cancelled) setData(fallback);
      });
    return () => {
      cancelled = true;
    };
    // `key` (id utente) è l'unico input: load e fallback cambiano a ogni render
  }, [key]);

  return data;
}
