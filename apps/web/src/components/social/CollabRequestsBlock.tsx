"use client";

import { SocialImage } from "@/components/shared/SocialImage";
import { useState, useEffect } from "react";
import { UserPlus, Check, X, Sparkles } from "lucide-react";

export interface CollabRequest {
  id: string;
  name: string;
  role: string;
  mutual: number;
  avatar: string;
}

const DEFAULT_REQUESTS: CollabRequest[] = [
  { id: "1", name: "Anna Loise", role: "Beatmaker / Productrice", mutual: 8, avatar: "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=150" },
  { id: "2", name: "Amour Lys", role: "Auteur & Interprète", mutual: 4, avatar: "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150" },
];

export function CollabRequestsBlock({ initialRequests = DEFAULT_REQUESTS }: { initialRequests?: CollabRequest[] }) {
  const [isMounted, setIsMounted] = useState(false);
  const [requests, setRequests] = useState<CollabRequest[]>(initialRequests);
  const [actionFeedback, setActionFeedback] = useState<{ id: string; type: "accepted" | "declined" } | null>(null);

  // Évite les décalages d'hydratation SSR/Client
  useEffect(() => {
    setIsMounted(true);
  }, []);

  const handleAction = (id: string, type: "accepted" | "declined") => {
    setActionFeedback({ id, type });

    setTimeout(() => {
      setRequests((prev) => prev.filter((req) => req.id !== id));
      setActionFeedback(null);
    }, 400);
  };

  if (!isMounted) {
    return (
      <div className="rounded-2xl bg-zinc-900/60 border border-zinc-800/80 p-4 shadow-xl space-y-4">
        <div className="flex items-center justify-between px-1">
          <h3 className="font-bold text-sm text-zinc-100 flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-violet-400" /> Demandes de Collab
          </h3>
          <span className="text-[10px] text-zinc-400 bg-zinc-800/80 px-2 py-0.5 rounded-full font-medium">
            {initialRequests.length} en attente
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-zinc-900/60 border border-zinc-800/80 p-4 shadow-xl space-y-4">
      <div className="flex items-center justify-between px-1">
        <h3 className="font-bold text-sm text-zinc-100 flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-violet-400" /> Demandes de Collab
        </h3>
        <span className="text-[10px] text-zinc-400 bg-zinc-800/80 px-2 py-0.5 rounded-full font-medium">
          {requests.length} en attente
        </span>
      </div>

      <div className="space-y-3">
        {requests.length > 0 ? (
          requests.map((req) => {
            const isProcessed = actionFeedback?.id === req.id;
            const feedbackType = actionFeedback?.type;

            return (
              <div
                key={req.id}
                className={`p-3 rounded-xl bg-zinc-950/50 border border-zinc-800/60 space-y-3 transition-all duration-300 ${
                  isProcessed
                    ? feedbackType === "accepted"
                      ? "border-emerald-500/50 bg-emerald-500/10 scale-[0.98] opacity-80"
                      : "border-rose-500/50 bg-rose-500/10 scale-[0.98] opacity-50"
                    : "hover:border-zinc-700"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <SocialImage width={36} height={36} src={req.avatar} alt={req.name} className="w-9 h-9 rounded-xl object-cover shrink-0" />
                  <div className="min-w-0 flex-1">
                    <h4 className="text-xs font-semibold text-zinc-100 truncate">{req.name}</h4>
                    <p className="text-[10px] text-violet-400 truncate">{req.role}</p>
                    <p className="text-[9px] text-zinc-500">{req.mutual} connexions en commun</p>
                  </div>
                </div>

                {isProcessed ? (
                  <div className="py-1.5 text-center text-xs font-semibold flex items-center justify-center gap-1.5 animate-in fade-in">
                    {feedbackType === "accepted" ? (
                      <span className="text-emerald-400 flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5" /> Collab acceptée !
                      </span>
                    ) : (
                      <span className="text-rose-400">Demande refusée</span>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleAction(req.id, "accepted")}
                      className="py-1.5 px-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-[11px] font-semibold transition flex items-center justify-center gap-1 shadow-md shadow-violet-600/20 cursor-pointer"
                    >
                      <Check className="w-3 h-3" /> Accepter
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAction(req.id, "declined")}
                      className="py-1.5 px-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] font-medium transition flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <X className="w-3 h-3" /> Refuser
                    </button>
                  </div>
                )}
              </div>
            );
          })
        ) : (
          <div className="py-6 text-center space-y-1">
            <p className="text-xs text-zinc-400 font-medium">Aucune demande en attente</p>
            <p className="text-[10px] text-zinc-600">Les nouvelles demandes apparaîtront ici.</p>
          </div>
        )}
      </div>
    </div>
  );
}