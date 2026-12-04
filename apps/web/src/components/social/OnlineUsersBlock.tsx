"use client";

import { SocialImage } from "@/components/shared/SocialImage";
import { useState } from "react";
import { Radio, MessageSquare, Search } from "lucide-react";

export interface UserOnline {
  id: string;
  name: string;
  status: string;
  avatar: string;
}

const DEFAULT_USERS: UserOnline[] = [
  { id: "1", name: "Aline Joker", status: "En studio", avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150" },
  { id: "2", name: "David Milar", status: "Écoute Ködörö Anthem", avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150" },
  { id: "3", name: "Samira Mahi", status: "En live Mix", avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150" },
  { id: "4", name: "Koffi Beats", status: "Composition", avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150" },
];

interface OnlineUsersBlockProps {
  users?: UserOnline[];
  onSelectUser?: (user: UserOnline) => void;
}

export function OnlineUsersBlock({ users = DEFAULT_USERS, onSelectUser }: OnlineUsersBlockProps) {
  const [userList] = useState<UserOnline[]>(users);
  const [searchQuery, setSearchQuery] = useState("");

  const filteredUsers = userList.filter((u) =>
    u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    u.status.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="rounded-2xl bg-zinc-900/60 border border-zinc-800/80 p-4 shadow-xl space-y-3">
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2 text-sm font-bold text-zinc-200">
          <Radio className="w-4 h-4 text-emerald-400 animate-pulse" />
          <span>En Ligne ({userList.length})</span>
        </div>
      </div>

      <div className="relative">
        <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-zinc-500" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Filtrer un utilisateur..."
          className="w-full bg-zinc-950/80 border border-zinc-800/80 rounded-xl pl-8 pr-3 py-1.5 text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-violet-500 transition"
        />
      </div>

      <div className="space-y-3 max-h-[220px] overflow-y-auto pr-1">
        {filteredUsers.length > 0 ? (
          filteredUsers.map((user) => (
            <div
              key={user.id}
              onClick={() => onSelectUser?.(user)}
              className="flex items-center justify-between group cursor-pointer p-1.5 rounded-xl hover:bg-zinc-800/50 transition"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative shrink-0">
                  <SocialImage width={36} height={36} src={user.avatar} alt={user.name} className="w-9 h-9 rounded-xl object-cover" />
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-zinc-900 absolute -bottom-0.5 -right-0.5" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-semibold text-zinc-200 group-hover:text-violet-400 transition truncate">{user.name}</h4>
                  <p className="text-[10px] text-zinc-400 truncate">{user.status}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectUser?.(user);
                }}
                className="p-1.5 rounded-lg bg-zinc-800 hover:bg-violet-600 text-zinc-400 hover:text-white transition cursor-pointer shrink-0"
              >
                <MessageSquare className="w-3.5 h-3.5" />
              </button>
            </div>
          ))
        ) : (
          <p className="text-xs text-zinc-500 text-center py-4">Aucun utilisateur en ligne.</p>
        )}
      </div>
    </div>
  );
}