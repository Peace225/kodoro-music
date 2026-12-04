import Link from "next/link";
import Image from "next/image";
import {
  ArrowUpRight,
  CalendarDays,
  Landmark,
} from "lucide-react";

import { INITIAL_TRACKS } from "@/data/catalogData";

export function RightSidebar() {
  return (
    <aside className="space-y-7 px-4 py-6">

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-bold">À découvrir</h2>
          <Link href="/catalog"
            className="text-xs text-orange-400">
            Tout voir
          </Link>
        </div>

        {INITIAL_TRACKS.slice(0, 1).map((track) => (
          <Link
            key={track.id}
            href={`/catalog/${encodeURIComponent(track.id)}`}
            className="group relative block aspect-[4/5] overflow-hidden rounded-2xl bg-zinc-900"
          >
            <Image
              src={track.coverUrl || "/default-cover.svg"}
              alt="Illustration musicale"
              fill
              sizes="260px"
              className="object-cover transition duration-500 group-hover:scale-105"
            />

            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent" />

            <div className="absolute inset-x-0 bottom-0 p-4">
              <p className="text-[10px] uppercase tracking-widest text-orange-400">
                Sélection démo
              </p>
              <h3 className="mt-2 font-bold">{track.artist}</h3>
              <p className="text-xs text-zinc-300">{track.genre}</p>
            </div>
          </Link>
        ))}
      </section>

      <section>
        <h2 className="mb-4 text-sm font-bold">
          Sélection musicale
        </h2>

        <div className="space-y-4">
          {INITIAL_TRACKS.slice(1, 5).map((track) => (
            <Link key={track.id}
              href={`/catalog/${encodeURIComponent(track.id)}`}
              className="flex items-center gap-3">
              <Image
                src={track.coverUrl || "/default-cover.svg"}
                alt=""
                width={44}
                height={44}
                className="h-11 w-11 rounded-lg object-cover"
              />

              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold">
                  {track.title}
                </p>
                <p className="mt-1 truncate text-[11px] text-zinc-500">
                  {track.artist}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <Link href="/live"
        className="block rounded-2xl border border-white/5 bg-[#18181b] p-4">
        <CalendarDays className="mb-3 h-6 w-6 text-orange-400" />
        <p className="text-sm font-bold">Music Live</p>
        <p className="mt-2 text-xs text-zinc-400">
          Concerts, festivals et événements musicaux.
        </p>
        <span className="mt-4 inline-flex items-center gap-2 text-xs font-bold text-orange-400">
          Voir les événements
          <ArrowUpRight className="h-4 w-4" />
        </span>
      </Link>

      <Link href="/heritage"
        className="block rounded-2xl border border-teal-500/10 bg-teal-500/5 p-4">
        <Landmark className="mb-3 h-6 w-6 text-teal-400" />
        <p className="text-sm font-bold">Music Heritage</p>
        <p className="mt-2 text-xs text-zinc-400">
          Découvrez nos racines musicales.
        </p>
        <ArrowUpRight className="mt-3 h-4 w-4 text-teal-400" />
      </Link>
    </aside>
  );
}
