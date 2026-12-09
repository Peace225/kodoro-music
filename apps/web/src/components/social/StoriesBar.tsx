"use client";

import { SocialImage } from "@/components/shared/SocialImage";
import { useState, useRef, useEffect, ChangeEvent } from "react";
import {
  Plus,
  X,
  Upload,
  Music,
  Video,
  Image as ImageIcon,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { StoryViewerModal } from "./StoryViewerModal";

// --- IMPORTS SWIPER ---
import { Swiper, SwiperSlide } from "swiper/react";
import { FreeMode, Navigation } from "swiper/modules";
import type { Swiper as SwiperType } from "swiper";
import "swiper/css";
import "swiper/css/free-mode";

export interface StoryItem {
  id: string;
  artist?: string;
  title?: string;
  cover?: string;
  mediaType?: "image" | "video" | "audio";
  avatar?: string;
  isAdd?: boolean;
}

const DEFAULT_STORIES: StoryItem[] = [
  { id: "add", isAdd: true },
  {
    id: "1",
    artist: "Samira Mahi",
    title: "Single Teaser",
    mediaType: "image",
    cover: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=300",
    avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150",
  },
  {
    id: "2",
    artist: "Aline Joker",
    title: "EP Out Soon",
    mediaType: "image",
    cover: "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=300",
    avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150",
  },
  {
    id: "3",
    artist: "David Milar",
    title: "Studio Session",
    mediaType: "image",
    cover: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=300",
    avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150",
  },
  {
    id: "4",
    artist: "Kodoro Vibes",
    title: "Live Session",
    mediaType: "video",
    cover: "https://images.unsplash.com/photo-1493225457124-a1a2a5f5f9af?w=300",
    avatar: "https://i.pravatar.cc/150?u=4",
  },
  {
    id: "5",
    artist: "Ténor 236",
    title: "Nouveau Beat",
    mediaType: "audio",
    cover: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=300",
    avatar: "https://i.pravatar.cc/150?u=5",
  },
];

export function StoriesBar({ initialStories = DEFAULT_STORIES }: { initialStories?: StoryItem[] }) {
  const [storiesList, setStoriesList] = useState<StoryItem[]>(initialStories);
  
  // Ref pour contrôler Swiper avec tes propres boutons
  const swiperRef = useRef<SwiperType | null>(null);

  // Modal d'ajout de story
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedMediaType, setSelectedMediaType] = useState<"image" | "video" | "audio">("image");
  const [storyTitle, setStoryTitle] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // Modal de visionnage plein écran
  const [isViewerOpen, setIsViewerOpen] = useState(false);
  const [viewerStartIndex, setViewerStartIndex] = useState(0);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const objectUrls = useRef(new Set<string>());

  useEffect(() => {
    const urls = objectUrls.current;

    return () => {
      urls.forEach(url => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);


  // --- CRÉATION DE STORY ---
  const handleOpenPicker = (type: "image" | "video" | "audio") => {
    setSelectedMediaType(type);
    if (fileInputRef.current) {
      fileInputRef.current.accept = `${type}/*`;
      fileInputRef.current.click();
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        objectUrls.current.delete(previewUrl);
      }

      const url = URL.createObjectURL(file);

      objectUrls.current.add(url);
      setPreviewUrl(url);
      setIsModalOpen(true);
    }
    e.target.value = "";
  };

  const handleCloseModal = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      objectUrls.current.delete(previewUrl);
    }
    setIsModalOpen(false);
    setStoryTitle("");
    setSelectedFile(null);
    setPreviewUrl(null);
  };

  const handlePublishStory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!previewUrl || selectedMediaType !== "image") return;

    const newStory: StoryItem = {
      id: `story-${Date.now()}`,
      artist: "Moi",
      title: storyTitle.trim() || "Nouvelle démo",
      mediaType: selectedMediaType,
      cover: previewUrl,
      avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150",
    };

    setStoriesList((previous) => [
      previous.find((story) => story.isAdd) ?? {
        id: "add",
        isAdd: true,
      },
      newStory,
      ...previous.filter((story) => !story.isAdd),
    ]);
    setIsModalOpen(false);
    setStoryTitle("");
    setSelectedFile(null);
    setPreviewUrl(null);
  };

  // --- VISIONNAGE DE STORY ---
  const handleViewStory = (targetId: string) => {
    const viewableStories = storiesList.filter((s) => !s.isAdd);
    const index = viewableStories.findIndex((s) => s.id === targetId);

    if (index !== -1) {
      setViewerStartIndex(index);
      setIsViewerOpen(true);
    }
  };

  const formattedStoriesForViewer = storiesList
    .filter((s) => !s.isAdd)
    .map((s) => ({
      id: s.id,
      username: s.artist || "Artiste",
      userAvatar: s.avatar || "",
      mediaUrl: s.cover || "",
      timeAgo: "Récemment",
    }));

  return (
    <>
      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        onChange={handleFileChange}
      />

      <div className="relative w-full group select-none">
        {/* FLÈCHES DE NAVIGATION DESKTOP */}
        <button
          type="button"
          onClick={() => swiperRef.current?.slidePrev()}
          className="hidden md:flex absolute left-2 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-zinc-900/90 border border-zinc-700/80 text-white items-center justify-center hover:bg-violet-600 hover:border-violet-500 transition-all shadow-lg opacity-0 group-hover:opacity-100 hover:scale-110 active:scale-95"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => swiperRef.current?.slideNext()}
          className="hidden md:flex absolute right-2 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-zinc-900/90 border border-zinc-700/80 text-white items-center justify-center hover:bg-violet-600 hover:border-violet-500 transition-all shadow-lg opacity-0 group-hover:opacity-100 hover:scale-110 active:scale-95"
        >
          <ChevronRight className="w-5 h-5" />
        </button>

        {/* INTÉGRATION DE SWIPER */}
        <Swiper
          onSwiper={(swiper) => (swiperRef.current = swiper)}
          modules={[FreeMode, Navigation]}
          slidesPerView="auto" // Permet aux cartes de garder leur largeur w-28 fixe
          spaceBetween={12} // Équivalent au gap-3 de Tailwind
          freeMode={true} // Permet un défilement libre et fluide comme sur Instagram
          className="w-full pb-2 px-1"
        >
          {storiesList.map((story) => (
            <SwiperSlide key={story.id} style={{ width: "auto" }}>
              {story.isAdd ? (
                <div className="w-28 h-40 shrink-0 rounded-2xl bg-zinc-900 border border-dashed border-zinc-700 hover:border-violet-500 p-2 flex flex-col items-center justify-between transition group/add">
                  <div className="text-center mt-1">
                    <span className="text-[10px] font-bold text-zinc-400 block uppercase tracking-wider">
                      Ajouter
                    </span>
                    <span className="text-[9px] text-violet-400 font-medium">Story / Démo</span>
                  </div>

                  <div className="flex items-center justify-center gap-1.5 w-full">
                    <button
                      type="button"
                      onClick={() => handleOpenPicker("image")}
                      title="Ajouter une photo"
                      className="p-1.5 rounded-lg bg-zinc-800 hover:bg-emerald-500/20 text-emerald-400 hover:text-emerald-300 transition"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenPicker("video")}
                      title="Ajouter une vidéo"
                      className="p-1.5 rounded-lg bg-zinc-800 hover:bg-indigo-500/20 text-indigo-400 hover:text-indigo-300 transition"
                    >
                      <Video className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenPicker("audio")}
                      title="Ajouter une démo audio"
                      className="p-1.5 rounded-lg bg-zinc-800 hover:bg-violet-500/20 text-violet-400 hover:text-violet-300 transition"
                    >
                      <Music className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="w-6 h-6 rounded-full bg-violet-600 text-white flex items-center justify-center mb-1 shadow-md shadow-violet-600/30">
                    <Plus className="w-3.5 h-3.5" />
                  </div>
                </div>
              ) : (
                <div
                  onClick={() => handleViewStory(story.id)}
                  className="w-28 h-40 shrink-0 rounded-2xl relative overflow-hidden group/item cursor-pointer border border-zinc-800 hover:border-violet-500 transition shadow-lg bg-zinc-950"
                >
                  <SocialImage width={112} height={160}
                    src={story.cover}
                    alt={story.title}
                    className="w-full h-full object-cover transition-all duration-500 ease-out group-hover/item:scale-110 group-hover/item:rotate-3"
                  />

                  <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/90 via-zinc-950/20 to-transparent" />

                  <div className="absolute top-2 right-2 p-1 rounded-full bg-zinc-900/80 backdrop-blur-md border border-zinc-700/50">
                    {story.mediaType === "video" && <Video className="w-3 h-3 text-indigo-400" />}
                    {story.mediaType === "audio" && <Music className="w-3 h-3 text-violet-400" />}
                    {(!story.mediaType || story.mediaType === "image") && (
                      <ImageIcon className="w-3 h-3 text-emerald-400" />
                    )}
                  </div>

                  <SocialImage width={28} height={28}
                    src={story.avatar}
                    alt={story.artist}
                    className="w-7 h-7 rounded-full border-2 border-violet-500 absolute top-2 left-2 object-cover"
                  />

                  <div className="absolute bottom-2 left-2 right-2">
                    <p className="text-[10px] font-bold text-white truncate">{story.artist}</p>
                    <p className="text-[9px] text-violet-300 truncate">{story.title}</p>
                  </div>
                </div>
              )}
            </SwiperSlide>
          ))}
        </Swiper>
      </div>

      {/* MODAL VISIONNEUSE DE STORY */}
      <StoryViewerModal
        isOpen={isViewerOpen}
        onClose={() => setIsViewerOpen(false)}
        stories={formattedStoriesForViewer}
        initialIndex={viewerStartIndex}
      />

      {/* MODAL DE CRÉATION ET PUBLICATION (Reste Inchangée) */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 max-w-sm w-full space-y-4 shadow-2xl relative">
            <button
              onClick={handleCloseModal}
              className="absolute top-4 right-4 p-1 rounded-full bg-zinc-800 text-zinc-400 hover:text-white transition"
            >
              <X className="w-4 h-4" />
            </button>

            <h3 className="text-base font-bold text-white flex items-center gap-2 capitalize">
              <Upload className="w-4 h-4 text-violet-400" /> Story {selectedMediaType}
            </h3>

            {previewUrl && (
              <div className="relative w-full h-52 rounded-xl overflow-hidden border border-zinc-800 bg-zinc-950 flex items-center justify-center">
                {selectedMediaType === "image" && (
                  <SocialImage width={640} height={208} src={previewUrl} alt="Aperçu photo" className="w-full h-full object-cover" />
                )}

                {selectedMediaType === "video" && (
                  <video src={previewUrl} controls className="w-full h-full object-cover" />
                )}

                {selectedMediaType === "audio" && (
                  <div className="p-4 flex flex-col items-center gap-3 text-center w-full">
                    <div className="w-16 h-16 rounded-2xl bg-violet-600/20 border border-violet-500/30 flex items-center justify-center text-violet-400 animate-pulse">
                      <Music className="w-8 h-8" />
                    </div>
                    <audio src={previewUrl} controls className="w-full h-8 mt-2" />
                    <span className="text-[11px] text-zinc-400 truncate max-w-[200px]">
                      {selectedFile?.name}
                    </span>
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handlePublishStory} className="space-y-3">
              {selectedMediaType !== "image" && (
                <p className="text-xs text-orange-300">
                  Aperçu local disponible. La publication
                  audio et vidéo sera activée avec le
                  service de stockage média.
                </p>
              )}
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Titre de l&apos;extrait / teaser</label>
                <input
                  type="text"
                  value={storyTitle}
                  onChange={(e) => setStoryTitle(e.target.value)}
                  placeholder={
                    selectedMediaType === "audio"
                      ? "Ex: Beat 140BPM Demo..."
                      : "Ex: Teaser Clip Official..."
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-violet-500 transition"
                  autoFocus
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-zinc-400 hover:bg-zinc-800 transition"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={!previewUrl || selectedMediaType !== "image"}
                  className="disabled:opacity-40 disabled:cursor-not-allowed px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold transition shadow-lg shadow-violet-600/20"
                >
                  Partager
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}