"use client";

import { usePathname } from "next/navigation";
import { useAudio } from "../context/AudioContext";
import { AudioPlayerBar } from "./AudioPlayerBar";

export function GlobalAudioPlayerBar() {
  const audio = useAudio();
  const pathname = usePathname();

  const hidden = [
    "/login",
    "/register",
    "/dashboard",
  ].some(route =>
    pathname === route ||
    pathname.startsWith(`${route}/`)
  );

  if (hidden && !audio.currentTrack) {
    return null;
  }

  return (
    <AudioPlayerBar
      isPlaying={audio.isPlaying}
      isLoading={audio.isLoading}
      currentTrack={audio.currentTrack}
      currentTime={audio.currentTime}
      duration={audio.duration}
      volume={audio.volume}
      queue={audio.queue}
      shuffle={audio.shuffle}
      repeatMode={audio.repeatMode}
      error={audio.error}
      onTogglePlay={audio.togglePlay}
      onSeek={audio.seek}
      onChangeVolume={audio.changeVolume}
      onNext={audio.nextTrack}
      onPrevious={audio.previousTrack}
      onShuffle={audio.toggleShuffle}
      onRepeat={audio.cycleRepeat}
      onPlayTrack={audio.playTrack}
      onRemoveTrack={audio.removeFromQueue}
    />
  );
}
