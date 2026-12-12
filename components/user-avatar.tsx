"use client";

import { useState } from "react";
import { UserRound } from "lucide-react";
import { cn } from "@/lib/utils";

export function UserAvatar({
  image,
  className,
}: {
  image?: string | null;
  className?: string;
}) {
  const [failedImage, setFailedImage] = useState<string | null>(null);

  return (
    <span className={cn("user-avatar", className)} aria-hidden="true">
      {image && failedImage !== image ? (
        // Private Blob avatars use an authenticated same-origin image route;
        // legacy data URIs and provider URLs remain supported.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={image}
          alt=""
          referrerPolicy="no-referrer"
          decoding="async"
          onError={() => setFailedImage(image)}
        />
      ) : (
        <UserRound />
      )}
    </span>
  );
}
