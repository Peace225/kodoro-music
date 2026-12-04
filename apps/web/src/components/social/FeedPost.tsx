"use client";

import { SocialImage } from "@/components/shared/SocialImage";
import { useState, useRef, useEffect } from "react";
import { 
  Heart, MessageSquare, Share2, MoreHorizontal, Play, 
  Send, Check, Facebook, Twitter, Link as LinkIcon, MessageCircle,
  Disc3, Radio
} from "lucide-react";

export interface PostComment {
  id: string;
  authorName: string;
  authorAvatar: string;
  content: string;
  timeAgo: string;
}

export interface FeedPostProps {
  id: string;
  authorName: string;
  authorAvatar: string;
  genre: string;
  timeAgo: string;
  content: string;
  studioName?: string;
  beatmakerName?: string;
  coverImage?: string;
  audioTrack?: { title: string; subtitle: string; duration: string; };
  initialLikes?: number;
  sharesCount?: number;
  initialCommentsList?: PostComment[];
}

// Palette de réactions
const REACTIONS = [
  { id: "like", icon: "👍", color: "text-blue-500", label: "J'aime" },
  { id: "heart", icon: "❤️", color: "text-rose-500", label: "J'adore" },
  { id: "fire", icon: "🔥", color: "text-orange-500", label: "Lourd" },
  { id: "laugh", icon: "😂", color: "text-yellow-500", label: "Haha" },
  { id: "clap", icon: "👏", color: "text-emerald-500", label: "Bravo" },
  { id: "mindblown", icon: "🤯", color: "text-purple-500", label: "Wouah" },
];

// Commentaires par défaut
const DEFAULT_COMMENTS: PostComment[] = [
  {
    id: "c1",
    authorName: "Alex Vance",
    authorAvatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150",
    content: "La prod est complètement folle ! Gros travail sur le mixage 🔥",
    timeAgo: "Il y a 15 min"
  },
  {
    id: "c2",
    authorName: "Sarah M.",
    authorAvatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150",
    content: "Le projet sort quand sur l'EP ? Ça tourne en boucle déjà !",
    timeAgo: "Il y a 5 min"
  }
];

export function FeedPost({
  authorName, authorAvatar, genre, timeAgo, content,
  studioName, beatmakerName, coverImage, audioTrack,
  initialLikes = 0, sharesCount = 0, initialCommentsList = DEFAULT_COMMENTS
}: FeedPostProps) {
  
  // --- ÉTATS ---
  const [activeReaction, setActiveReaction] = useState<string | null>(null);
  const [showReactionMenu, setShowReactionMenu] = useState(false);
  const [likesCount, setLikesCount] = useState(initialLikes);

  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [commentsList, setCommentsList] = useState<PostComment[]>(initialCommentsList);

  const [showShareMenu, setShowShareMenu] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [localSharesCount, setLocalSharesCount] = useState(sharesCount);

  // --- REFS ---
  const reactionContainerRef = useRef<HTMLDivElement>(null);
  const shareContainerRef = useRef<HTMLDivElement>(null);

  // --- FERMETURE AUTOMATIQUE EN CLIQUANT À L'EXTÉRIEUR ---
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (reactionContainerRef.current && !reactionContainerRef.current.contains(event.target as Node)) {
        setShowReactionMenu(false);
      }
      if (shareContainerRef.current && !shareContainerRef.current.contains(event.target as Node)) {
        setShowShareMenu(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // --- GESTION DES RÉACTIONS ---
  const handleReactionSelect = (reactionId: string) => {
    if (activeReaction === reactionId) {
      setActiveReaction(null);
      setLikesCount((prev) => prev - 1);
    } else {
      if (!activeReaction) setLikesCount((prev) => prev + 1);
      setActiveReaction(reactionId);
    }
    setShowReactionMenu(false);
  };

  const handleDefaultLikeClick = () => {
    if (activeReaction) {
      setActiveReaction(null);
      setLikesCount((prev) => prev - 1);
    } else {
      setActiveReaction("like");
      setLikesCount((prev) => prev + 1);
    }
  };

  // --- GESTION DU PARTAGE ---
  const shareToSocial = (network: string) => {
    const url = encodeURIComponent(window.location.href);
    const text = encodeURIComponent(`Regarde ce post de ${authorName} !`);
    
    let shareUrl = "";
    if (network === 'facebook') shareUrl = `https://www.facebook.com/sharer/sharer.php?u=${url}`;
    if (network === 'twitter') shareUrl = `https://twitter.com/intent/tweet?url=${url}&text=${text}`;
    if (network === 'whatsapp') shareUrl = `https://api.whatsapp.com/send?text=${text}%20${url}`;
    
    if (shareUrl) {
      window.open(shareUrl, '_blank', 'noopener,noreferrer,width=600,height=400');
      setLocalSharesCount((prev) => prev + 1);
      setShowShareMenu(false);
    }
  };

  const handleCopyLink = async () => {
    await navigator.clipboard.writeText(window.location.href);
    setIsCopied(true);
    setLocalSharesCount((prev) => prev + 1);
    setTimeout(() => {
      setIsCopied(false);
      setShowShareMenu(false);
    }, 1200);
  };

  const handleCommentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setCommentsList([
      ...commentsList,
      {
        id: `temp-${Date.now()}`,
        authorName: "Moi",
        authorAvatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150",
        content: commentText,
        timeAgo: "À l'instant",
      }
    ]);
    setCommentText("");
  };

  const currentReactionConf = REACTIONS.find((r) => r.id === activeReaction);

  return (
    <div className="rounded-2xl bg-zinc-900/60 border border-zinc-800/80 p-5 shadow-xl space-y-4">
      {/* HEADER */}
      <div className="flex items-center justify-between">
        <div className="flex items-start gap-3">
          <SocialImage width={40} height={40} src={authorAvatar} alt={authorName} className="w-10 h-10 rounded-xl object-cover ring-2 ring-violet-500/30 shrink-0" />
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h4 className="font-bold text-sm text-zinc-100">{authorName}</h4>
              <span className="text-xs text-zinc-500">• {timeAgo}</span>
            </div>

            {/* GENRE, BEATMAKER & STUDIO */}
            <div className="flex items-center gap-2 flex-wrap text-xs">
              <span className="text-violet-400 font-medium">{genre}</span>

              {beatmakerName && (
                <span className="inline-flex items-center gap-1 text-zinc-400 bg-zinc-800/60 px-2 py-0.5 rounded-md border border-zinc-700/50 text-[11px]">
                  <Disc3 className="w-3 h-3 text-amber-400" />
                  <span>Beat: <strong className="text-zinc-200 font-semibold">{beatmakerName}</strong></span>
                </span>
              )}

              {studioName && (
                <span className="inline-flex items-center gap-1 text-zinc-400 bg-zinc-800/60 px-2 py-0.5 rounded-md border border-zinc-700/50 text-[11px]">
                  <Radio className="w-3 h-3 text-emerald-400" />
                  <span>Studio: <strong className="text-zinc-200 font-semibold">{studioName}</strong></span>
                </span>
              )}
            </div>
          </div>
        </div>
        <button className="text-zinc-500 hover:text-zinc-300 p-1">
          <MoreHorizontal className="w-5 h-5" />
        </button>
      </div>

      {/* CONTENU */}
      <p className="text-sm text-zinc-300 leading-relaxed">{content}</p>

      {/* MEDIA */}
      {coverImage && (
        <div className="relative rounded-2xl overflow-hidden border border-zinc-800/80 group">
          <SocialImage width={720} height={288} src={coverImage} alt="Post Attachment" className="w-full h-72 object-cover transition duration-500" />
          <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/40 to-transparent" />
          {audioTrack && (
            <div className="absolute bottom-4 left-4 right-4 bg-zinc-900/90 backdrop-blur-md p-4 rounded-xl border border-zinc-800 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <button className="w-12 h-12 rounded-xl bg-violet-600 hover:bg-violet-500 text-white flex items-center justify-center transition shadow-lg shrink-0">
                  <Play className="w-5 h-5 fill-current ml-0.5" />
                </button>
                <div>
                  <h5 className="font-bold text-xs text-zinc-100">{audioTrack.title}</h5>
                  <p className="text-[10px] text-violet-400">{audioTrack.subtitle}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* BARRE D'ACTIONS */}
      <div className="flex items-center justify-between pt-2 text-xs text-zinc-400 border-t border-zinc-800/60">
        
        {/* BOUTON ET POPUP DE RÉACTION */}
        <div 
          ref={reactionContainerRef}
          className="relative"
          onMouseEnter={() => setShowReactionMenu(true)}
        >
          {showReactionMenu && (
            <div className="absolute bottom-full left-0 mb-2 bg-zinc-900/95 border border-zinc-700/80 rounded-full px-3 py-1.5 flex items-center gap-2.5 shadow-2xl z-30 animate-in fade-in slide-in-from-bottom-2 duration-150">
              {REACTIONS.map((react) => (
                <button
                  key={react.id}
                  onClick={() => handleReactionSelect(react.id)}
                  className="text-xl hover:scale-130 hover:-translate-y-1 transition-transform duration-150 p-1"
                  title={react.label}
                >
                  {react.icon}
                </button>
              ))}
            </div>
          )}

          <button 
            onClick={handleDefaultLikeClick}
            className={`flex items-center gap-1.5 transition py-2 ${currentReactionConf ? currentReactionConf.color + " font-semibold" : "hover:text-violet-400"}`}
          >
            {currentReactionConf ? (
              <span className="text-base animate-in zoom-in-50 duration-200">{currentReactionConf.icon}</span>
            ) : (
              <Heart className="w-4 h-4" />
            )}
            <span>{likesCount} {currentReactionConf ? currentReactionConf.label : "J'aime"}</span>
          </button>
        </div>

        {/* BOUTON COMMENTAIRES */}
        <button 
          onClick={() => setShowComments(!showComments)}
          className={`flex items-center gap-1.5 transition py-2 ${showComments ? "text-violet-400" : "hover:text-violet-400"}`}
        >
          <MessageSquare className={`w-4 h-4 ${showComments ? "fill-violet-400/20" : ""}`} />
          <span>{commentsList.length} Commentaires</span>
        </button>

        {/* BOUTON ET MENU DÉROULANT DE PARTAGE */}
        <div ref={shareContainerRef} className="relative">
          <button 
            onClick={() => setShowShareMenu(!showShareMenu)}
            className={`flex items-center gap-1.5 transition py-2 ${showShareMenu ? "text-indigo-400" : "hover:text-indigo-400"}`}
          >
            <Share2 className="w-4 h-4" />
            <span>{localSharesCount} Partages</span>
          </button>

          {showShareMenu && (
            <div className="absolute bottom-full right-0 mb-2 w-52 bg-zinc-900 border border-zinc-700/90 rounded-2xl shadow-2xl p-2 flex flex-col gap-1 z-30 animate-in fade-in slide-in-from-bottom-2 duration-150">
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 px-3 py-1">Partager via</span>
              
              <button 
                onClick={() => shareToSocial('whatsapp')} 
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-zinc-800 transition text-zinc-200 text-xs font-medium"
              >
                <MessageCircle className="w-4 h-4 text-emerald-400" /> WhatsApp
              </button>
              
              <button 
                onClick={() => shareToSocial('facebook')} 
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-zinc-800 transition text-zinc-200 text-xs font-medium"
              >
                <Facebook className="w-4 h-4 text-blue-500" /> Facebook
              </button>
              
              <button 
                onClick={() => shareToSocial('twitter')} 
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-zinc-800 transition text-zinc-200 text-xs font-medium"
              >
                <Twitter className="w-4 h-4 text-sky-400" /> X (Twitter)
              </button>

              <div className="h-px bg-zinc-800 my-1 mx-2" />
              
              <button 
                onClick={handleCopyLink} 
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-zinc-800 transition text-zinc-200 text-xs font-medium"
              >
                {isCopied ? <Check className="w-4 h-4 text-emerald-400" /> : <LinkIcon className="w-4 h-4 text-zinc-400" />} 
                <span>{isCopied ? "Lien copié !" : "Copier le lien"}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ZONE DE COMMENTAIRES */}
      {showComments && (
        <div className="pt-4 mt-2 border-t border-zinc-800/40">
          <div className="space-y-3 mb-4 max-h-[300px] overflow-y-auto pr-1">
            {commentsList.map((comment) => (
              <div key={comment.id} className="flex gap-2.5 items-start">
                <SocialImage width={32} height={32} src={comment.authorAvatar} alt={comment.authorName} className="w-8 h-8 rounded-full border border-zinc-800 shrink-0 object-cover mt-0.5" />
                <div className="flex-1">
                  <div className="bg-zinc-800/40 border border-zinc-700/30 rounded-2xl rounded-tl-sm px-3.5 py-2 inline-block">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-xs font-bold text-zinc-200">{comment.authorName}</span>
                      <span className="text-[10px] text-zinc-500">{comment.timeAgo}</span>
                    </div>
                    <p className="text-xs text-zinc-300 leading-relaxed">{comment.content}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleCommentSubmit} className="flex items-center gap-2 pt-2">
            <div className="w-8 h-8 rounded-full bg-violet-600/20 text-violet-400 flex justify-center items-center font-bold text-[10px] shrink-0">
              Moi
            </div>
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Écrivez un commentaire..."
              className="flex-1 bg-zinc-950 border border-zinc-800/80 rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-violet-500 transition"
            />
            <button type="submit" disabled={!commentText.trim()} className="p-2 bg-violet-600 hover:bg-violet-500 disabled:bg-zinc-800 text-white rounded-xl transition">
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}