"use client";

import { useState } from "react";
import { Bell, CheckCheck, X } from "lucide-react";
import { useToast } from "@/components/social/ToastProvider"; // Ajuste le chemin selon ton arborescence

export interface NotificationItem {
  id: string;
  text: React.ReactNode;
  time: string;
  type: "listen" | "payout" | "info";
}

const DEFAULT_NOTIFS: NotificationItem[] = [
  {
    id: "1",
    type: "listen",
    text: <><span className="font-semibold text-white">Aline Joker</span> a écouté votre démo <span className="text-violet-300">&quot;Abidjan Bounce&quot;</span>.</>,
    time: "Il y a 10 min",
  },
  {
    id: "2",
    type: "payout",
    text: <>Royauté de <span className="font-semibold text-emerald-400">+142.50 $</span> — exemple de versement simulé.</>,
    time: "Il y a 2h",
  },
];

export function NotificationsBlock({ notifications = DEFAULT_NOTIFS }: { notifications?: NotificationItem[] }) {
  const [notifsList, setNotifsList] = useState<NotificationItem[]>(notifications);
  const { showToast } = useToast();

  const dismissNotif = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setNotifsList((prev) => prev.filter((n) => n.id !== id));
    showToast("Notification supprimée", "info");
  };

  const clearAll = () => {
    setNotifsList([]);
    showToast("Toutes les notifications ont été effacées", "success");
  };

  return (
    <div className="rounded-2xl bg-zinc-900/60 border border-zinc-800/80 p-4 shadow-xl">
      <div className="flex items-center justify-between mb-3 px-1">
        <div className="flex items-center gap-2 text-sm font-bold text-zinc-200">
          <Bell className="w-4 h-4 text-violet-400" />
          <span>Notifications</span>
        </div>
        <div className="flex items-center gap-2">
          {notifsList.length > 0 && (
            <button
              type="button"
              onClick={clearAll}
              className="text-[10px] text-zinc-400 hover:text-zinc-200 transition cursor-pointer flex items-center gap-1 bg-zinc-800/50 hover:bg-zinc-800 px-2 py-0.5 rounded-md"
              title="Tout effacer"
            >
              <CheckCheck className="w-3 h-3" /> Tout effacer
            </button>
          )}
          <span className="px-2 py-0.5 rounded-full bg-violet-600 text-[10px] font-bold text-white">
            {notifsList.length} nouvelles
          </span>
        </div>
      </div>

      <div className="space-y-2 text-xs">
        {notifsList.length === 0 ? (
          <div className="py-6 text-center text-zinc-500 text-xs italic">
            Aucune nouvelle notification
          </div>
        ) : (
          notifsList.map((notif) => (
            <div
              key={notif.id}
              onClick={() => {
                if (notif.type === "payout") {
                  showToast("Exemple de notification financière", "payment");
                } else {
                  showToast("Redirection vers la démo...", "info");
                }
              }}
              className="group relative p-2.5 rounded-xl bg-zinc-800/40 hover:bg-zinc-800/80 transition cursor-pointer border border-zinc-800/50 flex items-start gap-2.5"
            >
              <div
                className={`w-2 h-2 rounded-full mt-1 shrink-0 ${
                  notif.type === "payout" ? "bg-emerald-500" : "bg-violet-500"
                }`}
              />
              <div className="flex-1 pr-4">
                <p className="text-zinc-200">{notif.text}</p>
                <span className="text-[10px] text-zinc-500 mt-0.5 block">{notif.time}</span>
              </div>
              <button
                type="button"
                onClick={(e) => dismissNotif(notif.id, e)}
                className="absolute right-2 top-2.5 opacity-0 group-hover:opacity-100 p-1 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-zinc-400 hover:text-white transition cursor-pointer"
                title="Supprimer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}