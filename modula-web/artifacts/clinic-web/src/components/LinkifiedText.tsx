import type { ReactNode } from "react";

const URL_PATTERN = /https?:\/\/[^\s<>"']+/gi;

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function LinkifiedText({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  const content: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let index = 0;

  while ((match = URL_PATTERN.exec(text)) !== null) {
    const rawUrl = match[0];
    const url = rawUrl.replace(/[.,!?;:]+$/, "");
    if (!url || !isHttpUrl(url)) continue;

    if (match.index > lastIndex) {
      content.push(text.slice(lastIndex, match.index));
    }

    content.push(
      <a
        key={`link-${index++}`}
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="underline underline-offset-2 hover:opacity-80"
      >
        {url}
      </a>,
    );

    if (url.length < rawUrl.length) {
      content.push(rawUrl.slice(url.length));
    }
    lastIndex = match.index + rawUrl.length;
  }

  if (lastIndex < text.length) {
    content.push(text.slice(lastIndex));
  }

  return <p className={`whitespace-pre-wrap break-words ${className}`}>{content}</p>;
}
