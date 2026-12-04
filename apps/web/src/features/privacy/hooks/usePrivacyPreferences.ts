"use client";

import { useEffect, useState } from "react";

import type {
  PrivacyPreferences,
} from "../data/privacyPreferences";

import {
  getPrivacyPreferences,
  PRIVACY_EVENT,
} from "../services/privacyStorage";

export function usePrivacyPreferences() {
  const [ready, setReady] = useState(false);

  const [preferences, setPreferences] =
    useState<PrivacyPreferences | null>(null);

  useEffect(() => {
    function refresh() {
      setPreferences(getPrivacyPreferences());
      setReady(true);
    }

    refresh();

    window.addEventListener(
      PRIVACY_EVENT,
      refresh
    );

    window.addEventListener(
      "storage",
      refresh
    );

    return () => {
      window.removeEventListener(
        PRIVACY_EVENT,
        refresh
      );

      window.removeEventListener(
        "storage",
        refresh
      );
    };
  }, []);

  return {
    ready,
    preferences,
    historyAllowed:
      preferences?.history === true,
    analyticsAllowed: false,
    marketingAllowed: false,
  };
}
