/**
 * Neutralizes potential prompt-injection markers inside untrusted document or email text
 * before passing it into an OpenAI prompt inside strict XML/delimiter fences.
 */
export function sanitizeUntrustedText(raw: string, maxLength = 24000): string {
  const trimmed = raw
    .replace(/\u0000/g, "")
    .replace(/<\/?untrusted_[^>]*>/gi, "[redacted-tag]")
    .replace(/\r\n/g, "\n")
    .trim();

  if (trimmed.length <= maxLength) {
    return trimmed;
  }
  return `${trimmed.slice(0, maxLength)}\n[...truncated at ${maxLength} characters]`;
}

export function sanitizeFileName(name: string): string {
  const base = name.split(/[/\\]/).pop() ?? "document";
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 140);
  return cleaned || "document";
}
