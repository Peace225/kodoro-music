"use client";

import {
  useState,
  useEffect,
  useRef,
  useCallback,
} from "react";

export interface Track {
  id: string;
  title: string;
  artist: string;
  audioUrl: string;
  genre?: string;
  coverUrl?: string;
  duration?: number;
}

export type RepeatMode = "off" | "all" | "one";

export function useAudioPlayer(initialQueue: Track[] = []) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const trackRef = useRef<Track | null>(null);
  const queueRef = useRef<Track[]>(initialQueue);
  const repeatRef = useRef<RepeatMode>("off");
  const shuffleRef = useRef(false);
  const requestRef = useRef(0);

  const [currentTrack, setCurrentTrack] =
    useState<Track | null>(null);

  const [queue, setQueue] = useState<Track[]>(initialQueue);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] =
    useState<RepeatMode>("off");

  const [error, setError] = useState<string | null>(null);

  const playTrack = useCallback((track: Track) => {
    const audio = audioRef.current;
    if (!audio) return;

    const request = ++requestRef.current;

    setError(null);
    setIsLoading(true);

    if (!queueRef.current.some(t => t.id === track.id)) {
      const updated = [...queueRef.current, track];
      queueRef.current = updated;
      setQueue(updated);
    }

    if (trackRef.current?.id !== track.id) {
      audio.pause();

      trackRef.current = track;
      setCurrentTrack(track);
      setCurrentTime(0);
      setDuration(0);
      setIsPlaying(false);

      audio.src = track.audioUrl;
    }

    audio.play().then(() => {
      if (request !== requestRef.current) return;

      setIsPlaying(!audio.paused);
      setIsLoading(false);
    }).catch(() => {
      if (request !== requestRef.current) return;

      setIsPlaying(false);
      setIsLoading(false);

      setError(
        "Impossible de lire ce morceau. Réessayez."
      );
    });
  }, []);

  const pause = useCallback(() => {
    requestRef.current += 1;
    audioRef.current?.pause();
    setIsPlaying(false);
    setIsLoading(false);
  }, []);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!audio.paused) {
      pause();
      return;
    }

    const track =
      trackRef.current ?? queueRef.current[0];

    if (track) playTrack(track);
  }, [pause, playTrack]);

  const seek = useCallback((time: number) => {
    const audio = audioRef.current;

    if (
      !audio ||
      !Number.isFinite(time) ||
      !Number.isFinite(audio.duration) ||
      audio.duration <= 0
    ) return;

    const position = Math.min(
      audio.duration,
      Math.max(0, time)
    );

    try {
      audio.currentTime = position;
      setCurrentTime(position);
    } catch {
      setError("Position de lecture indisponible.");
    }
  }, []);

  const changeVolume = useCallback((value: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(value)) return;

    const next = Math.min(1, Math.max(0, value));

    audio.volume = next;
    setVolume(next);
  }, []);

  const nextTrack = useCallback(() => {
    const tracks = queueRef.current;

    if (!tracks.length) return;

    const index = tracks.findIndex(
      t => t.id === trackRef.current?.id
    );

    if (shuffleRef.current && tracks.length > 1) {
      const candidates = tracks.filter(
        t => t.id !== trackRef.current?.id
      );

      const selected = candidates[
        Math.floor(Math.random() * candidates.length)
      ];

      if (selected) playTrack(selected);
      return;
    }

    const next = tracks[index + 1];

    if (next) {
      playTrack(next);
    } else if (repeatRef.current === "all") {
      const first = tracks[0];

      if (first) {
        if (first.id === trackRef.current?.id) {
          seek(0);
        }

        playTrack(first);
      }
    } else {
      pause();
    }
  }, [playTrack, pause, seek]);

  const previousTrack = useCallback(() => {
    const audio = audioRef.current;

    if (audio && audio.currentTime > 3) {
      seek(0);
      return;
    }

    const tracks = queueRef.current;

    const index = tracks.findIndex(
      t => t.id === trackRef.current?.id
    );

    const previous = tracks[index - 1];

    if (previous) {
      playTrack(previous);
    } else if (
      repeatRef.current === "all" &&
      tracks.length > 1
    ) {
      const last = tracks[tracks.length - 1];

      if (last) playTrack(last);
    } else {
      seek(0);
    }
  }, [playTrack, seek]);

  const toggleShuffle = useCallback(() => {
    const next = !shuffleRef.current;
    shuffleRef.current = next;
    setShuffle(next);
  }, []);

  const cycleRepeat = useCallback(() => {
    const next: RepeatMode =
      repeatRef.current === "off"
        ? "all"
        : repeatRef.current === "all"
          ? "one"
          : "off";

    repeatRef.current = next;
    setRepeatMode(next);
  }, []);

  const replaceQueue = useCallback((tracks: Track[]) => {
    const unique = Array.from(
      new Map(tracks.map(t => [t.id, t])).values()
    );

    const current = trackRef.current;

    if (
      current &&
      !unique.some(t => t.id === current.id)
    ) {
      unique.unshift(current);
    }

    queueRef.current = unique;
    setQueue(unique);
  }, []);

  const addToQueue = useCallback((track: Track) => {
    if (queueRef.current.some(t => t.id === track.id)) {
      return;
    }

    const next = [...queueRef.current, track];

    queueRef.current = next;
    setQueue(next);
  }, []);

  const removeFromQueue = useCallback((id: string) => {
    if (trackRef.current?.id === id) return;

    const next = queueRef.current.filter(
      track => track.id !== id
    );

    queueRef.current = next;
    setQueue(next);
  }, []);

  useEffect(() => {
    const audio = new Audio();

    audioRef.current = audio;
    audio.preload = "metadata";
    audio.volume = 0.8;

    const onTime = () => {
      setCurrentTime(
        Number.isFinite(audio.currentTime)
          ? audio.currentTime
          : 0
      );
    };

    const onDuration = () => {
      setDuration(
        Number.isFinite(audio.duration)
          ? audio.duration
          : 0
      );
    };

    const onPlaying = () => {
      setIsPlaying(true);
      setIsLoading(false);
      setError(null);
    };

    const onPause = () => setIsPlaying(false);

    const onWaiting = () => {
      if (!audio.paused) setIsLoading(true);
    };

    const onCanPlay = () => setIsLoading(false);

    const onError = () => {
      setIsPlaying(false);
      setIsLoading(false);
      setError("Source audio indisponible.");
    };

    const onVolume = () => setVolume(audio.volume);

    const onEnded = () => {
      setIsPlaying(false);
      setIsLoading(false);

      if (
        repeatRef.current === "one" &&
        trackRef.current
      ) {
        seek(0);
        playTrack(trackRef.current);
      } else {
        nextTrack();
      }
    };

    const events = {
      timeupdate: onTime,
      loadedmetadata: onDuration,
      durationchange: onDuration,
      playing: onPlaying,
      pause: onPause,
      waiting: onWaiting,
      canplay: onCanPlay,
      error: onError,
      volumechange: onVolume,
      ended: onEnded,
    };

    for (const [name, handler] of Object.entries(events)) {
      audio.addEventListener(name, handler);
    }

    return () => {
      requestRef.current += 1;

      for (const [name, handler] of Object.entries(events)) {
        audio.removeEventListener(name, handler);
      }

      audio.pause();
      audio.removeAttribute("src");
      audio.load();

      audioRef.current = null;
    };
  }, [nextTrack, playTrack, seek]);

  return {
    isPlaying,
    isLoading,
    currentTrack,
    currentTime,
    duration,
    volume,
    queue,
    shuffle,
    repeatMode,
    error,
    playTrack,
    togglePlay,
    pause,
    seek,
    changeVolume,
    nextTrack,
    previousTrack,
    toggleShuffle,
    cycleRepeat,
    replaceQueue,
    addToQueue,
    removeFromQueue,
  };
}
