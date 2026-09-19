"use client";

import { useAudio } from "../context/AudioContext";
import { AudioPlayerBar } from "./AudioPlayerBar";

export function GlobalAudioPlayerBar() {
  const {
    isPlaying,
    currentTrack,
    currentTime,
    duration,
    volume,
    togglePlay,
    seek,
    changeVolume,
  } = useAudio();

  if (!currentTrack) return null;

  return (
    <AudioPlayerBar
      isPlaying={isPlaying}
      currentTrack={currentTrack}
      currentTime={currentTime}
      duration={duration}
      volume={volume}
      onTogglePlay={togglePlay}
      onSeek={seek}
      onChangeVolume={changeVolume}
    />
  );
}