"use client";

import { useEffect, useRef } from "react";
import type { Track } from "@/hooks/useAudioPlayer";
import { recordListening } from "./listeningHistory";
import { usePrivacyPreferences } from "@/features/privacy/hooks/usePrivacyPreferences";

export function useListeningHistory(
  track: Track | null,
  currentTime: number,
  isPlaying: boolean
) {
  const { historyAllowed } = usePrivacyPreferences();

  const session = useRef({
    trackId: "",
    previousTime: 0,
    accumulated: 0,
    recorded: false,
  });

  useEffect(() => {
    if (!historyAllowed) {
      session.current = {
        trackId: "",
        previousTime: 0,
        accumulated: 0,
        recorded: false,
      };
      return;
    }

    if (!track || !Number.isFinite(currentTime)) {
      return;
    }

    if (session.current.trackId !== track.id) {
      session.current = {
        trackId: track.id,
        previousTime: currentTime,
        accumulated: 0,
        recorded: false,
      };
    }

    const state = session.current;
    const delta = currentTime - state.previousTime;

    state.previousTime = currentTime;

    if (!isPlaying || state.recorded) return;

    // Ignorer les sauts importants liés au déplacement
    // manuel de la position de lecture.
    if (delta > 0 && delta <= 1.5) {
      state.accumulated += delta;
    }

    if (state.accumulated >= 3) {
      state.recorded = recordListening(track);
    }
  }, [track, currentTime, isPlaying, historyAllowed]);
}
