"use client";

import {
  createContext,
  useContext,
  type ReactNode,
} from "react";

import { useAudioPlayer } from "@/hooks/useAudioPlayer";
import { useMediaSession } from "@/hooks/useMediaSession";
import { INITIAL_TRACKS } from "@/data/catalogData";
import { useListeningHistory } from "@/features/library/services/useListeningHistory";

type AudioContextType =
  ReturnType<typeof useAudioPlayer>;

const AudioContext =
  createContext<AudioContextType | undefined>(
    undefined
  );

export function AudioProvider({
  children,
}: {
  children: ReactNode;
}) {
  const audioPlayer = useAudioPlayer(INITIAL_TRACKS);

  useMediaSession(audioPlayer);

  useListeningHistory(
    audioPlayer.currentTrack,
    audioPlayer.currentTime,
    audioPlayer.isPlaying
  );

  return (
    <AudioContext.Provider value={audioPlayer}>
      {children}
    </AudioContext.Provider>
  );
}

export function useAudio() {
  const context = useContext(AudioContext);

  if (!context) {
    throw new Error(
      "useAudio must be used within an AudioProvider"
    );
  }

  return context;
}
