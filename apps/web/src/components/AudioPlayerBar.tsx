"use client";

import { useState } from "react";
import Image from "next/image";

import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  Volume2,
  VolumeX,
  ListMusic,
  Music2,
  LoaderCircle,
  X,
  AudioLines,
} from "lucide-react";

import {
  motion,
  AnimatePresence,
  useReducedMotion,
} from "framer-motion";

import type {
  Track,
  RepeatMode,
} from "@/hooks/useAudioPlayer";

interface AudioPlayerBarProps {
  isPlaying: boolean;
  isLoading?: boolean;
  currentTrack: Track | null;
  currentTime: number;
  duration: number;
  volume: number;

  queue?: Track[];
  shuffle?: boolean;
  repeatMode?: RepeatMode;
  error?: string | null;

  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onChangeVolume: (volume: number) => void;

  onNext?: () => void;
  onPrevious?: () => void;
  onShuffle?: () => void;
  onRepeat?: () => void;
  onPlayTrack?: (track: Track) => void;
  onRemoveTrack?: (id: string) => void;
}

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return "0:00";
  }

  return `${Math.floor(seconds / 60)}:${String(
    Math.floor(seconds % 60)
  ).padStart(2, "0")}`;
}

const controlClass =
  "grid h-9 w-9 shrink-0 place-items-center rounded-full text-zinc-300 transition hover:bg-white/10 hover:text-white disabled:opacity-30";

export function AudioPlayerBar({
  isPlaying,
  isLoading = false,
  currentTrack,
  currentTime,
  duration,
  volume,
  queue = [],
  shuffle = false,
  repeatMode = "off",
  error = null,
  onTogglePlay,
  onSeek,
  onChangeVolume,
  onNext,
  onPrevious,
  onShuffle,
  onRepeat,
  onPlayTrack,
  onRemoveTrack,
}: AudioPlayerBarProps) {
  const reduced = useReducedMotion();

  const [queueOpen, setQueueOpen] = useState(false);
  const [lastVolume, setLastVolume] = useState(0.8);

  const safeDuration =
    Number.isFinite(duration) && duration > 0
      ? duration
      : 0;

  const safeTime =
    Number.isFinite(currentTime)
      ? Math.min(safeDuration, Math.max(0, currentTime))
      : 0;

  const activeIndex = queue.findIndex(
    track => track.id === currentTrack?.id
  );

  const canPlay = Boolean(currentTrack || queue.length);

  const RepeatIcon =
    repeatMode === "one" ? Repeat1 : Repeat;

  function toggleMute() {
    if (volume > 0) {
      setLastVolume(volume);
      onChangeVolume(0);
    } else {
      onChangeVolume(lastVolume || 0.8);
    }
  }

  return (
    <section
      aria-label="Lecteur musical"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-white/10 bg-[#121214]/95 px-3 pb-[max(10px,env(safe-area-inset-bottom))] pt-3 backdrop-blur-xl lg:px-6"
    >

      <AnimatePresence>
        {queueOpen && (
          <motion.section
            id="kodoro-audio-queue"
            aria-label="File d'attente"
            initial={
              reduced ? false : { opacity: 0, y: 15 }
            }
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{
              duration: reduced ? 0 : 0.25,
            }}
            className="absolute bottom-full right-2 mb-3 w-[calc(100%_-_16px)] max-w-md overflow-hidden rounded-2xl border border-white/10 bg-[#18181b] shadow-2xl"
          >

            <div className="flex items-center justify-between border-b border-white/10 p-4">
              <div>
                <h2 className="font-bold">
                  File d&apos;attente
                </h2>

                <p className="mt-1 text-xs text-zinc-400">
                  {queue.length} morceau(x)
                </p>
              </div>

              <button
                type="button"
                aria-label="Fermer la file d'attente"
                onClick={() => setQueueOpen(false)}
                className={controlClass}
              >
                <X size={18} />
              </button>
            </div>

            <div className="max-h-[min(45dvh,360px)] overflow-y-auto p-2">

              {queue.length === 0 && (
                <p className="p-6 text-center text-sm text-zinc-400">
                  Votre file d&apos;attente est vide.
                </p>
              )}

              {queue.map((track, index) => {
                const active =
                  track.id === currentTrack?.id;

                return (
                  <div
                    key={track.id}
                    className={`flex items-center gap-3 rounded-xl p-2 ${
                      active
                        ? "bg-orange-500/10"
                        : "hover:bg-white/5"
                    }`}
                  >
                    <span className="w-5 text-center text-xs text-zinc-400">
                      {active && isPlaying
                        ? <AudioLines
                            size={15}
                            className="text-orange-400"
                          />
                        : index + 1}
                    </span>

                    <Image
                      src={
                        track.coverUrl ||
                        "/default-cover.svg"
                      }
                      alt=""
                      width={40}
                      height={40}
                      className="h-10 w-10 rounded-lg object-cover"
                    />

                    <button
                      type="button"
                      onClick={() =>
                        active && isPlaying
                          ? onTogglePlay()
                          : onPlayTrack?.(track)
                      }
                      aria-label={
                        active && isPlaying
                          ? `Mettre ${track.title} en pause`
                          : `Lire ${track.title}`
                      }
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className={`truncate text-sm font-semibold ${
                        active ? "text-orange-400" : ""
                      }`}>
                        {track.title}
                      </p>

                      <p className="truncate text-xs text-zinc-400">
                        {track.artist}
                      </p>
                    </button>

                    {!active && onRemoveTrack && (
                      <button
                        type="button"
                        aria-label={`Retirer ${track.title} de la file`}
                        onClick={() =>
                          onRemoveTrack(track.id)
                        }
                        className={controlClass}
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                );
              })}

            </div>

          </motion.section>
        )}
      </AnimatePresence>

      {error && (
        <p
          role="alert"
          className="mx-auto mb-2 max-w-[1800px] text-xs text-rose-300"
        >
          {error}
        </p>
      )}

      <div className="mx-auto grid max-w-[1800px] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 lg:grid-cols-[minmax(0,1fr)_minmax(280px,2fr)_minmax(0,1fr)]">

        {/* MORCEAU ACTUEL */}

        <div className="flex min-w-0 items-center gap-3">

          {currentTrack ? (
            <Image
              src={
                currentTrack.coverUrl ||
                "/default-cover.svg"
              }
              alt=""
              width={48}
              height={48}
              className="h-12 w-12 shrink-0 rounded-lg object-cover"
            />
          ) : (
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-orange-500/10 text-orange-400">
              <Music2 size={23} />
            </div>
          )}

          <div className="min-w-0">
            <p className="truncate text-sm font-bold">
              {currentTrack?.title ?? "Ködörö Music"}
            </p>

            <p className="truncate text-xs text-zinc-400">
              {currentTrack?.artist ??
                "Choisissez un morceau"}
            </p>

            {isPlaying && (
              <div
                aria-hidden="true"
                className="mt-1 flex h-3 items-center gap-[3px]"
              >
                {[5, 10, 7, 12, 6].map((h, i) => (
                  <motion.span
                    key={i}
                    style={{ height: h }}
                    animate={
                      reduced
                        ? { scaleY: 1 }
                        : { scaleY: [0.5, 1, 0.5] }
                    }
                    transition={{
                      duration: 0.7 + i * 0.08,
                      repeat: reduced ? 0 : Infinity,
                    }}
                    className="w-[3px] rounded-full bg-orange-400"
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* COMMANDES CENTRALES */}

        <div className="flex items-center justify-center gap-1 sm:gap-2">

          <button
            type="button"
            aria-label="Lecture aléatoire"
            aria-pressed={shuffle}
            disabled={!onShuffle || queue.length < 2}
            onClick={onShuffle}
            className={`${controlClass} hidden sm:grid ${
              shuffle ? "!text-orange-400" : ""
            }`}
          >
            <Shuffle size={17} />
          </button>

          <button
            type="button"
            aria-label="Morceau précédent"
            disabled={!onPrevious || !currentTrack}
            onClick={onPrevious}
            className={controlClass}
          >
            <SkipBack size={20} fill="currentColor" />
          </button>

          <motion.button
            type="button"
            aria-label={
              isPlaying ? "Pause" : "Lecture"
            }
            disabled={!canPlay}
            onClick={onTogglePlay}
            whileTap={
              reduced ? undefined : { scale: 0.9 }
            }
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#ff783e] text-black transition hover:bg-orange-300 disabled:opacity-40"
          >
            {isLoading ? (
              <LoaderCircle
                size={20}
                className="motion-safe:animate-spin"
              />
            ) : isPlaying ? (
              <Pause size={21} fill="currentColor" />
            ) : (
              <Play size={21} fill="currentColor" />
            )}
          </motion.button>

          <button
            type="button"
            aria-label="Morceau suivant"
            disabled={
              !onNext ||
              !queue.length ||
              (
                activeIndex === queue.length - 1 &&
                repeatMode !== "all" &&
                !shuffle
              )
            }
            onClick={onNext}
            className={controlClass}
          >
            <SkipForward size={20} fill="currentColor" />
          </button>

          <button
            type="button"
            aria-label={`Répétition : ${
              repeatMode === "off"
                ? "désactivée"
                : repeatMode === "all"
                  ? "file complète"
                  : "un morceau"
            }`}
            disabled={!onRepeat}
            onClick={onRepeat}
            className={`${controlClass} hidden sm:grid ${
              repeatMode !== "off"
                ? "!text-orange-400"
                : ""
            }`}
          >
            <RepeatIcon size={17} />
          </button>

        </div>

        {/* VOLUME ET FILE */}

        <div className="col-span-2 flex items-center justify-end gap-1 lg:col-span-1">

          <button
            type="button"
            aria-label={
              volume === 0
                ? "Réactiver le son"
                : "Couper le son"
            }
            onClick={toggleMute}
            className={controlClass}
          >
            {volume === 0
              ? <VolumeX size={18} />
              : <Volume2 size={18} />}
          </button>

          <input
            type="range"
            aria-label="Volume"
            min={0}
            max={1}
            step={0.01}
            value={volume}
            onChange={e =>
              onChangeVolume(Number(e.target.value))
            }
            className="min-w-0 w-20 accent-[#ff783e] lg:w-24"
          />

          <button
            type="button"
            aria-label="Afficher la file d'attente"
            aria-expanded={queueOpen}
            aria-controls={
              queueOpen ? "kodoro-audio-queue" : undefined
            }
            onClick={() => setQueueOpen(v => !v)}
            className={`${controlClass} ${
              queueOpen ? "!text-orange-400" : ""
            }`}
          >
            <ListMusic size={20} />
          </button>

        </div>

        {/* PROGRESSION REELLE */}

        <div className="col-span-2 flex items-center gap-3 text-xs tabular-nums text-zinc-400 lg:col-start-2 lg:col-end-3">
          <span>{formatTime(safeTime)}</span>

          <input
            type="range"
            aria-label="Position de lecture"
            min={0}
            max={safeDuration || 1}
            step={0.1}
            value={safeTime}
            disabled={!safeDuration}
            onChange={e =>
              onSeek(Number(e.target.value))
            }
            className="min-w-0 flex-1 accent-[#ff783e]"
          />

          <span>{formatTime(safeDuration)}</span>
        </div>

      </div>
    </section>
  );
}
