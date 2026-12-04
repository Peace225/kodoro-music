"use client";

import Image from "next/image";

interface SocialImageProps {
  src?: string | null;
  alt?: string;
  width: number;
  height: number;
  className?: string;
  sizes?: string;
}

export function SocialImage({
  src,
  alt = "",
  width,
  height,
  className,
  sizes,
}: SocialImageProps) {
  let source = src?.trim() || "/default-cover.svg";
  let unoptimized = false;

  if (source.startsWith("blob:") || source.startsWith("data:image/")) {
    unoptimized = true;
  } else if (
    source.startsWith("/") &&
    !source.startsWith("//")
  ) {
    unoptimized = source.endsWith(".svg");
  } else {
    try {
      const url = new URL(source);

      if (url.protocol !== "https:") {
        source = "/default-cover.svg";
        unoptimized = true;
      } else {
        unoptimized =
          url.hostname !== "images.unsplash.com";
      }
    } catch {
      source = "/default-cover.svg";
      unoptimized = true;
    }
  }

  return (
    <Image
      src={source}
      alt={alt}
      width={width}
      height={height}
      sizes={sizes}
      unoptimized={unoptimized}
      className={className}
    />
  );
}
