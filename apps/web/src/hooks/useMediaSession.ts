"use client";

import { useEffect } from "react";
import type { useAudioPlayer } from "./useAudioPlayer";

export function useMediaSession(
  audio: ReturnType<typeof useAudioPlayer>
) {
  const {
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    playTrack,
    pause,
    nextTrack,
    previousTrack,
    seek,
  } = audio;

  useEffect(() => {
    if (
      typeof navigator === "undefined" ||
      !("mediaSession" in navigator)
    ) return;

    const session = navigator.mediaSession;

    if (
      !currentTrack ||
      typeof MediaMetadata === "undefined"
    ) {
      session.metadata = null;
      session.playbackState = "none";
      return;
    }

    session.metadata = new MediaMetadata({
      title: currentTrack.title,
      artist: currentTrack.artist,
      album: "Ködörö Music",
      artwork: currentTrack.coverUrl
        ? [{ src: currentTrack.coverUrl }]
        : [],
    });

    const handlers: Partial<
      Record<MediaSessionAction, MediaSessionActionHandler>
    > = {
      play: () => playTrack(currentTrack),
      pause: () => pause(),
      nexttrack: () => nextTrack(),
      previoustrack: () => previousTrack(),
      seekto: details => {
        if (typeof details.seekTime === "number") {
          seek(details.seekTime);
        }
      },
    };

    const actions = Object.keys(
      handlers
    ) as MediaSessionAction[];

    for (const action of actions) {
      try {
        session.setActionHandler(
          action,
          handlers[action] ?? null
        );
      } catch {
        // Certaines commandes ne sont pas supportées.
      }
    }

    return () => {
      for (const action of actions) {
        try {
          session.setActionHandler(action, null);
        } catch {
          // Compatibilité navigateur.
        }
      }

      session.metadata = null;
      session.playbackState = "none";
    };

  }, [
    currentTrack,
    playTrack,
    pause,
    nextTrack,
    previousTrack,
    seek,
  ]);

  useEffect(() => {
    if (
      typeof navigator === "undefined" ||
      !("mediaSession" in navigator)
    ) return;

    navigator.mediaSession.playbackState =
      !currentTrack
        ? "none"
        : isPlaying
          ? "playing"
          : "paused";
  }, [currentTrack, isPlaying]);

  useEffect(() => {
    if (
      typeof navigator === "undefined" ||
      !("mediaSession" in navigator) ||
      !currentTrack ||
      !Number.isFinite(duration) ||
      duration <= 0
    ) return;

    try {
      navigator.mediaSession.setPositionState({
        duration,
        playbackRate: 1,
        position: Math.min(
          duration,
          Math.max(0, currentTime || 0)
        ),
      });
    } catch {
      // Position non supportée par le navigateur.
    }
  }, [currentTrack, currentTime, duration]);
}
