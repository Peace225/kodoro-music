"use client"; // Ajout obligatoire pour Next.js App Router

import { SocialImage } from "@/components/shared/SocialImage";
import React from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Autoplay } from 'swiper/modules';

// Import des styles Swiper nécessaires
import 'swiper/css';

export interface Story {
  id: string;
  author: string;
  avatarUrl: string;
  isNew: boolean;
}

interface StoryCarouselProps {
  stories: Story[];
  onSelectStory?: (story: Story) => void;
}

export const StoryCarousel: React.FC<StoryCarouselProps> = ({ stories, onSelectStory }) => {
  const hasNewStories = stories.some((story) => story.isNew);
  const sortedStories = [...stories].sort((a, b) => Number(b.isNew) - Number(a.isNew));

  return (
    <div className="w-full max-w-xl mx-auto py-4 px-2">
      <Swiper
        slidesPerView={4.5}
        spaceBetween={12}
        loop={true} // CORRECTIF : Permet au carrousel de tourner en boucle infinie
        autoplay={
          hasNewStories
            ? {
                delay: 2500,
                disableOnInteraction: false,
                pauseOnMouseEnter: true,
              }
            : false
        }
        modules={[Autoplay]}
        breakpoints={{
          640: { slidesPerView: 5.5, spaceBetween: 16 },
          768: { slidesPerView: 6.5, spaceBetween: 18 },
        }}
        className="w-full"
      >
        {sortedStories.map((story) => (
          <SwiperSlide key={story.id}>
            <button
              onClick={() => onSelectStory?.(story)}
              className="flex flex-col items-center focus:outline-none group"
            >
              <div
                className={`p-[2px] rounded-full transition-all duration-300 ${
                  story.isNew
                    ? 'bg-gradient-to-tr from-amber-400 via-rose-500 to-purple-600 animate-pulse'
                    : 'bg-gray-300 opacity-70'
                }`}
              >
                <div className="bg-white p-[2px] rounded-full">
                  <SocialImage width={64} height={64}
                    src={story.avatarUrl}
                    alt={story.author}
                    className="w-14 h-14 md:w-16 md:h-16 rounded-full object-cover group-hover:scale-105 transition-transform"
                  />
                </div>
              </div>

              <span className="text-xs mt-1.5 font-medium text-gray-700 truncate w-16 text-center">
                {story.author}
              </span>
            </button>
          </SwiperSlide>
        ))}
      </Swiper>
    </div>
  );
};