"use client";

import Image from "next/image";

function getYoutubeEmbedUrl(url) {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes("youtu.be")) {
      const id = parsed.pathname.replace("/", "");
      return id ? `https://www.youtube.com/embed/${id}` : null;
    }
    if (parsed.hostname.includes("youtube.com")) {
      if (parsed.pathname.startsWith("/embed/")) return url;
      const id = parsed.searchParams.get("v");
      return id ? `https://www.youtube.com/embed/${id}` : null;
    }
  } catch {
    return null;
  }
  return null;
}

export default function MediaBlock({
  imageUrl,
  videoUrl,
  alt = "MicroSave media",
  className = "",
}) {
  if (!imageUrl && !videoUrl) return null;
  const ytEmbed = getYoutubeEmbedUrl(videoUrl);

  return (
    <div className={`space-y-3 ${className}`}>
      {imageUrl && (
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
          <Image
            src={imageUrl}
            alt={alt}
            width={960}
            height={540}
            unoptimized
            className="h-auto max-h-80 w-full object-cover"
          />
        </div>
      )}
      {videoUrl && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-900">
          {ytEmbed ? (
            <iframe
              src={ytEmbed}
              title={alt}
              className="aspect-video w-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <video controls className="aspect-video w-full" src={videoUrl} />
          )}
        </div>
      )}
    </div>
  );
}
