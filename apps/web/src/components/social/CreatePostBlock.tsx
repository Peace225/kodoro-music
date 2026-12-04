"use client";

import { SocialImage } from "@/components/shared/SocialImage";
import { useState, useRef, ChangeEvent } from "react";
import { Image as ImageIcon, Video, Music2, Send, X, FileAudio } from "lucide-react";

interface MediaFile {
  type: "image" | "video" | "audio";
  file: File;
  previewUrl: string;
}

interface CreatePostBlockProps {
  avatarText?: string;
  onPostSubmit?: (postData: { text: string; media: MediaFile | null }) => void;
}

export function CreatePostBlock({ avatarText = "KM", onPostSubmit }: CreatePostBlockProps) {
  const [content, setContent] = useState("");
  const [selectedMedia, setSelectedMedia] = useState<MediaFile | null>(null);

  // References vers les inputs de fichiers masqués
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

  // Gestionnaire de sélection de fichier
  const handleFileChange = (e: ChangeEvent<HTMLInputElement>, type: "image" | "video" | "audio") => {
    const file = e.target.files?.[0];
    if (file) {
      const previewUrl = URL.createObjectURL(file);
      setSelectedMedia({ type, file, previewUrl });
    }
    // Réinitialisation de la valeur de l'input pour permettre la sélection du même fichier si besoin
    e.target.value = "";
  };

  // Suppression du média sélectionné
  const handleRemoveMedia = () => {
    if (selectedMedia?.previewUrl) {
      URL.revokeObjectURL(selectedMedia.previewUrl);
    }
    setSelectedMedia(null);
  };

  // Soumission du formulaire
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() && !selectedMedia) return;

    if (onPostSubmit) {
      onPostSubmit({ text: content, media: selectedMedia });
    }

    // Réinitialisation après publication
    setContent("");
    handleRemoveMedia();
  };

  return (
    <form onSubmit={handleSubmit} className="rounded-2xl bg-zinc-900/60 border border-zinc-800/80 p-4 shadow-xl space-y-4">
      {/* INPUTS DE FICHIERS MASQUÉS */}
      <input
        type="file"
        ref={imageInputRef}
        accept="image/*"
        className="hidden"
        onChange={(e) => handleFileChange(e, "image")}
      />
      <input
        type="file"
        ref={videoInputRef}
        accept="video/*"
        className="hidden"
        onChange={(e) => handleFileChange(e, "video")}
      />
      <input
        type="file"
        ref={audioInputRef}
        accept="audio/*"
        className="hidden"
        onChange={(e) => handleFileChange(e, "audio")}
      />

      {/* ZONE DE SAISIE */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-violet-600 flex items-center justify-center font-bold text-white shrink-0">
          {avatarText}
        </div>
        <input
          type="text"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Partagez une démo, une annonce de concert ou un teaser d'album..."
          className="w-full bg-zinc-950/80 border border-zinc-800 rounded-xl px-4 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-violet-500 transition"
        />
      </div>

      {/* APERÇU DU MÉDIA SÉLECTIONNÉ */}
      {selectedMedia && (
        <div className="relative rounded-xl overflow-hidden border border-zinc-800 bg-zinc-950 p-2">
          <button
            type="button"
            onClick={handleRemoveMedia}
            className="absolute top-3 right-3 p-1.5 rounded-full bg-zinc-900/80 text-zinc-300 hover:text-white hover:bg-rose-600/80 transition z-10"
          >
            <X className="w-4 h-4" />
          </button>

          {selectedMedia.type === "image" && (
            <SocialImage width={640} height={240}
              src={selectedMedia.previewUrl}
              alt="Aperçu photo"
              className="max-h-60 w-full object-cover rounded-lg"
            />
          )}

          {selectedMedia.type === "video" && (
            <video
              src={selectedMedia.previewUrl}
              controls
              className="max-h-60 w-full rounded-lg"
            />
          )}

          {selectedMedia.type === "audio" && (
            <div className="flex items-center gap-3 p-3 bg-zinc-900 rounded-lg">
              <FileAudio className="w-8 h-8 text-violet-400 shrink-0" />
              <div className="overflow-hidden">
                <p className="text-xs font-semibold text-zinc-200 truncate">{selectedMedia.file.name}</p>
                <p className="text-[10px] text-zinc-500">{(selectedMedia.file.size / (1024 * 1024)).toFixed(2)} MB</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* BARRE D'ACTIONS */}
      <div className="flex flex-wrap items-center justify-between pt-3 border-t border-zinc-800/60 gap-2">
        <div className="flex items-center gap-1 sm:gap-3">
          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-emerald-400 text-xs font-medium transition"
          >
            <ImageIcon className="w-4 h-4 text-emerald-400" />
            <span>Photo</span>
          </button>

          <button
            type="button"
            onClick={() => videoInputRef.current?.click()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-indigo-400 text-xs font-medium transition"
          >
            <Video className="w-4 h-4 text-indigo-400" />
            <span>Vidéo</span>
          </button>

          <button
            type="button"
            onClick={() => audioInputRef.current?.click()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-violet-400 text-xs font-medium transition"
          >
            <Music2 className="w-4 h-4 text-violet-400" />
            <span>Démo EP / Album</span>
          </button>
        </div>

        <button
          type="submit"
          disabled={!content.trim() && !selectedMedia}
          className="px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold transition flex items-center gap-1.5 shadow-lg shadow-violet-600/20"
        >
          <Send className="w-3.5 h-3.5" /> Publier
        </button>
      </div>
    </form>
  );
}