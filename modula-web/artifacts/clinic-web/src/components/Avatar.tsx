import { StorageImage } from "@/components/StorageImage";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

/**
 * Returns a fully-qualified src URL for an avatar stored in object storage.
 * Accepts either an object-storage path (/objects/…) or a full http(s) URL.
 */
export function avatarSrc(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith("http")) return url;
  return `${BASE}/api/storage${url}`;
}

/**
 * Derives up-to-2-character initials from a display name.
 */
export function getInitials(name: string | null | undefined): string {
  if (!name) return "?";
  return name
    .trim()
    .split(/\s+/)
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

interface UserAvatarProps {
  name?: string | null;
  avatarUrl?: string | null;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
  colorClass?: string;
}

const sizeClasses = {
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-14 w-14 text-xl",
  xl: "h-20 w-20 text-2xl",
};

/**
 * Reusable avatar that shows a photo when available, falling back to initials.
 */
export function UserAvatar({
  name,
  avatarUrl,
  size = "md",
  className = "",
  colorClass = "bg-primary/10 text-primary",
}: UserAvatarProps) {
  const src = avatarSrc(avatarUrl);
  const initials = getInitials(name);
  const sz = sizeClasses[size];

  return (
    <div
      className={`${sz} rounded-full flex-shrink-0 overflow-hidden flex items-center justify-center font-semibold ${!src ? colorClass : ""} ${className}`}
    >
      {src ? (
        <StorageImage
          src={avatarUrl}
          alt={name ?? "Avatar"}
          className="w-full h-full object-cover"
          fallback={<span className={colorClass}>{initials}</span>}
        />
      ) : (
        initials
      )}
    </div>
  );
}
