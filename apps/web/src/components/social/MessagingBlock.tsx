"use client";

import { SocialImage } from "@/components/shared/SocialImage";
import { useState, useRef, useEffect } from "react";
import { MessageSquare, Search, Send, ArrowLeft, Check, CheckCheck } from "lucide-react";

export interface MessageDetail {
  id: string;
  sender: "user" | "contact";
  text: string;
  time: string;
  status?: "sent" | "delivered" | "read";
}

export interface MessageItem {
  id: string;
  name: string;
  msg: string;
  time: string;
  unread: boolean;
  avatar: string;
  chatHistory?: MessageDetail[];
}

const DEFAULT_MESSAGES: MessageItem[] = [
  {
    id: "1",
    name: "Ahammed Ali",
    msg: "Bro, le beat Afrobeat est lourd ! 🔥",
    time: "12m",
    unread: true,
    avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150",
    chatHistory: [
      { id: "h1", sender: "contact", text: "Salut ! J'ai écouté ton dernier extrait.", time: "12:15", status: "read" },
      { id: "h2", sender: "contact", text: "Bro, le beat Afrobeat est lourd ! 🔥", time: "12:18", status: "read" }
    ]
  },
  {
    id: "2",
    name: "Mark William",
    msg: "On valide la collab pour la semaine pro ?",
    time: "1h",
    unread: false,
    avatar: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150",
    chatHistory: [
      { id: "h1", sender: "contact", text: "On valide la collab pour la semaine pro ?", time: "11:30", status: "read" }
    ]
  },
  {
    id: "3",
    name: "Eve Life",
    msg: "L'extrait de l'EP a fait 10k vues sur TikTok.",
    time: "3h",
    unread: false,
    avatar: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150",
    chatHistory: [
      { id: "h1", sender: "contact", text: "L'extrait de l'EP a fait 10k vues sur TikTok.", time: "09:40", status: "read" }
    ]
  },
  {
    id: "4",
    name: "Love LJ",
    msg: "Merci pour le retour sur le mixage !",
    time: "1j",
    unread: false,
    avatar: "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150",
    chatHistory: [
      { id: "h1", sender: "contact", text: "Merci pour le retour sur le mixage !", time: "Hier", status: "read" }
    ]
  },
];

export function MessagingBlock({ initialMessages = DEFAULT_MESSAGES }: { initialMessages?: MessageItem[] }) {
  const [messagesList, setMessagesList] = useState<MessageItem[]>(initialMessages);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeContactId, setActiveContactId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [isContactTyping, setIsContactTyping] = useState(false);

  const chatScrollRef = useRef<HTMLDivElement>(null);

  // Contact sélectionné
  const activeContact = messagesList.find((m) => m.id === activeContactId);

  // Auto-scroll vers le bas lors de l'envoi de messages ou de l'écriture
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [activeContact?.chatHistory, isContactTyping]);

  // Filtre par recherche
  const filteredMessages = messagesList.filter((m) =>
    m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    m.msg.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Ouvrir une conversation, marquer comme lue et passer les messages de l'utilisateur à "read"
  const handleSelectContact = (id: string) => {
    setActiveContactId(id);
    setMessagesList((prev) =>
      prev.map((msg) => {
        if (msg.id === id) {
          const updatedHistory = msg.chatHistory?.map((h) => 
            h.sender === "user" ? { ...h, status: "read" as const } : h
          );
          return { ...msg, unread: false, chatHistory: updatedHistory };
        }
        return msg;
      })
    );
  };

  // Envoyer une réponse avec simulation du statut et de la frappe
  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim() || !activeContactId) return;

    const userText = replyText.trim();
    const newDetail: MessageDetail = {
      id: `m-${Date.now()}`,
      sender: "user",
      text: userText,
      time: "À l'instant",
      status: "delivered", // Statut initial livré
    };

    setMessagesList((prev) =>
      prev.map((msg) => {
        if (msg.id === activeContactId) {
          const updatedHistory = [...(msg.chatHistory || []), newDetail];
          return {
            ...msg,
            msg: `Moi: ${userText}`,
            time: "À l'instant",
            chatHistory: updatedHistory,
          };
        }
        return msg;
      })
    );

    setReplyText("");

    // Simuler le passage du statut à "read" après 1.5 seconde
    setTimeout(() => {
      setMessagesList((prev) =>
        prev.map((msg) => {
          if (msg.id === activeContactId) {
            const updatedHistory = msg.chatHistory?.map((h) =>
              h.id === newDetail.id ? { ...h, status: "read" as const } : h
            );
            return { ...msg, chatHistory: updatedHistory };
          }
          return msg;
        })
      );
    }, 1500);

    // Simuler l'indicateur "en train d&apos;écrire..." du contact après 2 secondes
    setTimeout(() => {
      setIsContactTyping(true);
    }, 2000);

    // Simuler l'envoi d'une réponse automatique du contact après 4 secondes
    setTimeout(() => {
      setIsContactTyping(false);
      const contactReply: MessageDetail = {
        id: `m-resp-${Date.now()}`,
        sender: "contact",
        text: "Bien reçu ! On en discute très vite. 🚀",
        time: "À l'instant",
      };
      setMessagesList((prev) =>
        prev.map((msg) => {
          if (msg.id === activeContactId) {
            return {
              ...msg,
              msg: "Bien reçu ! On en discute très vite. 🚀",
              time: "À l'instant",
              chatHistory: [...(msg.chatHistory || []), contactReply],
            };
          }
          return msg;
        })
      );
    }, 4500);
  };

  return (
    <div className="rounded-2xl bg-zinc-900/60 border border-zinc-800/80 p-4 shadow-xl space-y-4 min-h-[360px] flex flex-col justify-between">
      {/* VUE CHAT DÉTAILLÉ */}
      {activeContact ? (
        <div className="flex flex-col h-full space-y-3">
          {/* HEADER CHAT */}
          <div className="flex items-center justify-between pb-2 border-b border-zinc-800/80">
            <button
              type="button"
              onClick={() => setActiveContactId(null)}
              className="flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition"
            >
              <ArrowLeft className="w-4 h-4" /> Retour
            </button>
            <div className="flex items-center gap-2">
              <SocialImage width={24} height={24} src={activeContact.avatar} alt={activeContact.name} className="w-6 h-6 rounded-lg object-cover" />
              <div className="flex flex-col items-end sm:items-start">
                <span className="text-xs font-bold text-zinc-100">{activeContact.name}</span>
                {isContactTyping && (
                  <span className="text-[9px] text-violet-400 animate-pulse">en train d&apos;écrire...</span>
                )}
              </div>
            </div>
          </div>

          {/* LISTE DES MESSAGES DU CHAT */}
          <div ref={chatScrollRef} className="flex-1 space-y-2 overflow-y-auto max-h-[220px] pr-1 scrollbar-none">
            {activeContact.chatHistory?.map((chat) => (
              <div
                key={chat.id}
                className={`flex flex-col ${chat.sender === "user" ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[80%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                    chat.sender === "user"
                      ? "bg-violet-600 text-white rounded-tr-none shadow-md shadow-violet-600/20"
                      : "bg-zinc-800/80 text-zinc-200 rounded-tl-none border border-zinc-700/50"
                  }`}
                >
                  {chat.text}
                </div>
                <span className="text-[9px] text-zinc-500 mt-0.5 px-1 flex items-center gap-1">
                  {chat.time}
                  {chat.sender === "user" && (
                    <>
                      {chat.status === "sent" && <Check className="w-3 h-3 text-zinc-500" role="img" aria-label="Envoyé" />}
                      {chat.status === "delivered" && <CheckCheck className="w-3 h-3 text-zinc-400" role="img" aria-label="Livré" />}
                      {chat.status === "read" && <CheckCheck className="w-3 h-3 text-violet-400" role="img" aria-label="Lu" />}
                    </>
                  )}
                </span>
              </div>
            ))}

            {/* INDICATEUR DE FRAPPE ANIMÉ */}
            {isContactTyping && (
              <div className="flex items-center gap-1.5 px-3 py-2 bg-zinc-800/80 border border-zinc-700/50 rounded-2xl rounded-tl-none w-fit text-xs text-zinc-400">
                <span className="flex gap-1 items-center">
                  <span className="w-1.5 h-1.5 bg-violet-400 rounded-full animate-bounce [animation-delay:-0.3s]"></span>
                  <span className="w-1.5 h-1.5 bg-violet-400 rounded-full animate-bounce [animation-delay:-0.15s]"></span>
                  <span className="w-1.5 h-1.5 bg-violet-400 rounded-full animate-bounce"></span>
                </span>
              </div>
            )}
          </div>

          {/* INPUT RÉPONSE */}
          <form onSubmit={handleSendMessage} className="flex items-center gap-2 pt-2 border-t border-zinc-800/80">
            <input
              type="text"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder={`Répondre à ${activeContact.name}...`}
              className="flex-1 bg-zinc-950 border border-zinc-800/80 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-violet-500 transition"
              autoFocus
            />
            <button
              type="submit"
              disabled={!replyText.trim()}
              className="p-2 bg-violet-600 hover:bg-violet-500 disabled:bg-zinc-800 text-white rounded-xl transition shadow-lg shadow-violet-600/20"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      ) : (
        /* VUE LISTE DES CONVERSATIONS */
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h3 className="font-bold text-sm text-zinc-100 flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-violet-400" /> Messagerie
            </h3>
            <span className="text-[10px] text-violet-400 font-medium">Simulation</span>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-zinc-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher un artiste..."
              className="w-full bg-zinc-950/80 border border-zinc-800/80 rounded-xl pl-8 pr-3 py-1.5 text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-violet-500 transition"
            />
          </div>

          <div className="space-y-1 max-h-[240px] overflow-y-auto pr-1">
            {filteredMessages.length > 0 ? (
              filteredMessages.map((msg) => (
                <div
                  key={msg.id}
                  onClick={() => handleSelectContact(msg.id)}
                  className="flex items-start justify-between p-2 rounded-xl hover:bg-zinc-800/50 transition cursor-pointer group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <SocialImage width={32} height={32} src={msg.avatar} alt={msg.name} className="w-8 h-8 rounded-xl object-cover shrink-0" />
                    <div className="truncate">
                      <h4 className="text-xs font-semibold text-zinc-200 group-hover:text-violet-400 transition truncate">
                        {msg.name}
                      </h4>
                      <p className={`text-[10px] truncate ${msg.unread ? "text-zinc-100 font-semibold" : "text-zinc-400"}`}>
                        {msg.msg}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end shrink-0 pl-1">
                    <span className="text-[9px] text-zinc-500">{msg.time}</span>
                    {msg.unread && <span className="w-2 h-2 rounded-full bg-violet-500 mt-1" />}
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs text-zinc-500 text-center py-4">Aucune conversation trouvée.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}