"use client";

import { useEffect, useState } from "react";

import {
  FAVORITES_KEY,
  FAVORITES_EVENT,
  readFavorites,
  toggleStoredFavorite,
  clearFavorites,
} from "../services/favoritesStorage";

export function useFavorites() {
  const [favorites, setFavorites] =
    useState<string[]>([]);

  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState(false);

  useEffect(() => {
    function refresh() {
      const result = readFavorites();

      setFavorites(result.ids);
      setStorageError(result.error);
      setReady(true);
    }

    function handleStorage(event: StorageEvent) {
      if (
        event.key === FAVORITES_KEY ||
        event.key === null
      ) {
        refresh();
      }
    }

    refresh();

    window.addEventListener(
      FAVORITES_EVENT,
      refresh
    );

    window.addEventListener(
      "storage",
      handleStorage
    );

    return () => {
      window.removeEventListener(
        FAVORITES_EVENT,
        refresh
      );

      window.removeEventListener(
        "storage",
        handleStorage
      );
    };
  }, []);

  function toggleFavorite(id: string) {
    if (!ready) return false;

    const success = toggleStoredFavorite(id);

    if (!success) setStorageError(true);

    return success;
  }

  function removeAllFavorites() {
    if (!ready) return false;

    const success = clearFavorites();

    if (!success) setStorageError(true);

    return success;
  }

  return {
    favorites,
    ready,
    storageError,
    toggleFavorite,
    removeAllFavorites,
  };
}
