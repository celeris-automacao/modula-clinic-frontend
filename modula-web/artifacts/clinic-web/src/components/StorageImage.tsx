import {
  useEffect,
  useState,
  type AnchorHTMLAttributes,
  type ReactNode,
  type VideoHTMLAttributes,
} from "react";
import { useQuery } from "@tanstack/react-query";
import { ApiError, customFetch } from "@workspace/api-client-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface StorageObjectUrlResponse {
  url: string;
  expiresInSeconds: number;
}

const isDirectUrl = (src: string | null | undefined): boolean =>
  Boolean(src && /^(https?:\/\/|blob:|data:)/i.test(src));

export function useStorageObjectUrl(src: string | null | undefined) {
  const directUrl = isDirectUrl(src);
  const { data: signedUrl, isLoading, error } = useQuery({
    queryKey: ["storage-object-url", src],
    enabled: Boolean(src && !directUrl),
    staleTime: 4 * 60 * 1000,
    refetchInterval: 4 * 60 * 1000,
    retry: false,
    queryFn: async () => {
      if (!src) return null;

      try {
        const response = await customFetch<StorageObjectUrlResponse>(
          `${BASE}/api/storage/objects/sign?path=${encodeURIComponent(src)}`,
          { responseType: "json" },
        );
        return response.url;
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) {
          return `${BASE}/api/storage${src}`;
        }
        throw error;
      }
    },
  });

  return {
    url: directUrl ? src : signedUrl,
    isLoading,
    error,
  };
}

interface StorageImageProps {
  src: string | null | undefined;
  alt: string;
  className: string;
  fallback: ReactNode;
}

export function StorageImage({
  src,
  alt,
  className,
  fallback,
}: StorageImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const { url } = useStorageObjectUrl(src);

  useEffect(() => {
    setFailedSrc(null);
  }, [src]);

  const imageSrc = url;
  if (!imageSrc || failedSrc === src) return fallback;

  return (
    <img
      src={imageSrc}
      alt={alt}
      className={className}
      onError={() => setFailedSrc(src ?? null)}
    />
  );
}

interface StorageLinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> {
  href: string | null | undefined;
}

export function StorageLink({ href, onClick, ...props }: StorageLinkProps) {
  const { url } = useStorageObjectUrl(href);
  return (
    <a
      {...props}
      href={url ?? undefined}
      aria-disabled={!url || undefined}
      onClick={(event) => {
        if (!url) event.preventDefault();
        onClick?.(event);
      }}
    />
  );
}

interface StorageVideoProps extends Omit<VideoHTMLAttributes<HTMLVideoElement>, "src"> {
  src: string | null | undefined;
}

export function StorageVideo({ src, ...props }: StorageVideoProps) {
  const { url } = useStorageObjectUrl(src);
  return url ? <video {...props} src={url} /> : null;
}
