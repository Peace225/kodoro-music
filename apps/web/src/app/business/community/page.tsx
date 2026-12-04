"use client";

import { SocialImage } from "@/components/shared/SocialImage";
import { useState, useRef } from "react";
import { ProfileCard } from "@/components/social/ProfileCard";
import { NotificationsBlock } from "@/components/social/NotificationsBlock";
import { MarketingBlock } from "@/components/social/MarketingBlock";
import { OnlineUsersBlock, UserOnline } from "@/components/social/OnlineUsersBlock";
import { SettingsBlock } from "@/components/social/SettingsBlock";
import { StoriesBar } from "@/components/social/StoriesBar";
import { CreatePostBlock } from "@/components/social/CreatePostBlock";
import { FeedPost } from "@/components/social/FeedPost";
import { MessagingBlock } from "@/components/social/MessagingBlock";
import { CollabRequestsBlock } from "@/components/social/CollabRequestsBlock";
import { MOCK_POSTS } from "@/data/mockPosts";
import { ArrowLeft, Send, Image as ImageIcon, Smile, Paperclip, Phone, Video, MoreVertical, X } from "lucide-react";


// 👇 1. Ajoute l'import de ton lecteur audio




export default function CommunityPage() {
  const [activeChatUser, setActiveChatUser] = useState<UserOnline | null>(null);
  const [messageInput, setMessageInput] = useState("");
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [attachedFile, setAttachedFile] = useState<string | null>(null);
  const [attachedImage, setAttachedImage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const [conversationMessages, setConversationMessages] = useState<Array<{
    id: string;
    sender: "me" | "them";
    text: string;
    time: string;
    file?: string;
    image?: string;
  }>>([
    { id: "1", sender: "them", text: "Salut ! Bien ou quoi ?", time: "Il y a 10 min" },
    { id: "2", sender: "me", text: "Tranquille et toi ? Dis-moi, tu en es où sur le projet ?", time: "Il y a 5 min" },
  ]);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageInput.trim() && !attachedFile && !attachedImage) return;

    const newMessage = {
      id: Date.now().toString(),
      sender: "me" as const,
      text: messageInput,
      time: "À l'instant",
      file: attachedFile || undefined,
      image: attachedImage || undefined,
    };

    setConversationMessages((prev) => [...prev, newMessage]);
    setMessageInput("");
    setAttachedFile(null);
    setAttachedImage(null);
    setShowEmojiPicker(false);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setAttachedFile(file.name);
      setAttachedImage(null);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.type.startsWith("image/")) {
      const imageUrl = URL.createObjectURL(file);
      setAttachedImage(imageUrl);
      setAttachedFile(null);
    }
  };

  const addEmoji = (emoji: string) => {
    setMessageInput((prev) => prev + emoji);
    setShowEmojiPicker(false);
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex justify-center pb-24">
      <div className="max-w-[1600px] w-full px-4 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">

        <aside className="rounded-xl border border-orange-400/20 bg-orange-500/5 p-4 text-xs text-zinc-300 lg:col-span-12">
          <strong className="text-orange-400">
            Communauté de démonstration
          </strong>
          <p className="mt-2">
            Les profils, publications et conversations
            sont simulés. Aucun message réel ne sera envoyé.
          </p>
        </aside>

        {/* COLONNE GAUCHE (Profil, Notifications, Marketing, En Ligne, Paramètres) */}
        <aside className="lg:col-span-3 space-y-5">
          <ProfileCard />
          <NotificationsBlock />
          <MarketingBlock />
          <OnlineUsersBlock onSelectUser={(user) => setActiveChatUser(user)} />
          <SettingsBlock />
        </aside>

        {/* COLONNE CENTRALE (Fil d'actualité ou Discussion active) */}
        <main className="lg:col-span-6 space-y-6">
          {activeChatUser ? (
            /* INTERFACE DE DISCUSSION ACTIVE DANS LA COLONNE CENTRALE */
            <div className="rounded-2xl bg-zinc-900/60 border border-zinc-800/80 shadow-xl flex flex-col h-[calc(100vh-80px)] overflow-hidden relative">
              {/* En-tête de la discussion */}
              <div className="p-4 bg-zinc-900/90 border-b border-zinc-800/80 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveChatUser(null)}
                    className="p-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition cursor-pointer flex items-center gap-1.5 text-xs font-medium"
                  >
                    <ArrowLeft className="w-4 h-4" /> Retour au fil
                  </button>
                  <div className="flex items-center gap-2.5">
                    <div className="relative">
                      <SocialImage width={40} height={40} src={activeChatUser.avatar} alt={activeChatUser.name} className="w-10 h-10 rounded-xl object-cover" />
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-zinc-900 absolute -bottom-0.5 -right-0.5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-zinc-100">{activeChatUser.name}</h3>
                      <p className="text-[11px] text-emerald-400 font-medium">{activeChatUser.status}</p>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button type="button" className="p-2 rounded-xl bg-zinc-800/50 hover:bg-zinc-800 text-zinc-400 hover:text-white transition cursor-pointer">
                    <Phone className="w-4 h-4" />
                  </button>
                  <button type="button" className="p-2 rounded-xl bg-zinc-800/50 hover:bg-zinc-800 text-zinc-400 hover:text-white transition cursor-pointer">
                    <Video className="w-4 h-4" />
                  </button>
                  <button type="button" className="p-2 rounded-xl bg-zinc-800/50 hover:bg-zinc-800 text-zinc-400 hover:text-white transition cursor-pointer">
                    <MoreVertical className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Corps des messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {conversationMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${msg.sender === "me" ? "items-end" : "items-start"}`}
                  >
                    <div
                      className={`max-w-[75%] p-3.5 rounded-2xl text-xs leading-relaxed shadow-md space-y-2 ${
                        msg.sender === "me"
                          ? "bg-violet-600 text-white rounded-br-none"
                          : "bg-zinc-800/80 border border-zinc-700/50 text-zinc-200 rounded-bl-none"
                      }`}
                    >
                      {msg.image && (
                        <SocialImage width={480} height={208} src={msg.image} alt="Image envoyée" className="rounded-xl max-h-52 w-full object-cover border border-white/10" />
                      )}
                      {msg.file && (
                        <div className="bg-black/20 px-2.5 py-1.5 rounded-lg text-[11px] font-mono flex items-center gap-1.5 border border-white/10">
                          <Paperclip className="w-3 h-3 shrink-0" />
                          <span className="truncate">{msg.file}</span>
                        </div>
                      )}
                      {msg.text && <p>{msg.text}</p>}
                    </div>
                    <span className="text-[10px] text-zinc-500 mt-1 px-1">{msg.time}</span>
                  </div>
                ))}
              </div>

              {/* Sélecteur d'émojis contextuel */}
              {showEmojiPicker && (
                <div className="absolute bottom-20 left-4 bg-zinc-900 border border-zinc-800 p-2.5 rounded-2xl shadow-2xl flex gap-2 z-10 animate-in fade-in zoom-in-95">
                  {["🔥", "👍", "❤️", "😂", "🎵", "🚀", "💡", "👏", "✨", "🙌"].map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => addEmoji(emoji)}
                      className="w-8 h-8 rounded-xl hover:bg-zinc-800 flex items-center justify-center text-base transition cursor-pointer"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              )}

              {/* Aperçu du fichier ou de l'image joint(e) avant envoi */}
              {attachedFile && (
                <div className="px-4 py-2 bg-zinc-900/95 border-t border-zinc-800/80 flex items-center justify-between text-xs text-zinc-300">
                  <div className="flex items-center gap-2 truncate">
                    <Paperclip className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                    <span className="truncate font-medium">{attachedFile}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAttachedFile(null)}
                    className="p-1 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-white transition cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {attachedImage && (
                <div className="px-4 py-2 bg-zinc-900/95 border-t border-zinc-800/80 flex items-center justify-between text-xs text-zinc-300">
                  <div className="flex items-center gap-3">
                    <SocialImage width={40} height={40} src={attachedImage} alt="Aperçu" className="w-10 h-10 rounded-lg object-cover border border-zinc-700" />
                    <span className="text-zinc-400 italic">Image prête à être envoyée</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAttachedImage(null)}
                    className="p-1.5 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-white transition cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Inputs cachés pour l'upload natif */}
              <input type="file" ref={fileInputRef} onChange={handleFileUpload} className="hidden" />
              <input type="file" ref={imageInputRef} accept="image/*" onChange={handleImageUpload} className="hidden" />

              {/* Barre d'écriture du message interactive */}
              <form onSubmit={handleSendMessage} className="p-3 bg-zinc-900/90 border-t border-zinc-800/80 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="p-2.5 rounded-xl bg-zinc-800/50 hover:bg-zinc-800 text-zinc-400 hover:text-white transition cursor-pointer"
                  title="Joindre un fichier"
                >
                  <Paperclip className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  className="p-2.5 rounded-xl bg-zinc-800/50 hover:bg-zinc-800 text-zinc-400 hover:text-white transition cursor-pointer"
                  title="Envoyer une image"
                >
                  <ImageIcon className="w-4 h-4" />
                </button>
                <input
                  type="text"
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  placeholder={`Écrire un message à ${activeChatUser.name}...`}
                  className="flex-1 bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-violet-500 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                  className={`p-2.5 rounded-xl transition cursor-pointer ${
                    showEmojiPicker ? "bg-violet-600 text-white" : "bg-zinc-800/50 hover:bg-zinc-800 text-zinc-400 hover:text-white"
                  }`}
                  title="Insérer un émoji"
                >
                  <Smile className="w-4 h-4" />
                </button>
                <button
                  type="submit"
                  disabled={!messageInput.trim() && !attachedFile && !attachedImage}
                  className="p-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:bg-zinc-800 text-white transition shadow-lg shadow-violet-600/20 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          ) : (
            /* FIL D'ACTUALITÉ NORMAL */
            <>
              <StoriesBar />
              <CreatePostBlock />

              {/* Rendu dynamique des posts à partir du fichier data/mockPosts.ts */}
              {MOCK_POSTS.map((post) => (
                <FeedPost key={post.id} {...post} />
              ))}
            </>
          )}
        </main>

        {/* COLONNE DROITE (Messagerie, Demandes de collab) */}
        <aside className="lg:col-span-3 space-y-5">
          <MessagingBlock />
          <CollabRequestsBlock />
        </aside>

      </div>

    </div>
  );
}