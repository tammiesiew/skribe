import type { Author, ChatSelectionDraft, ReviewThread } from "./types";

export function buildChatSelectionDraft(options: {
  messageId: string;
  messageAuthor: Author;
  text: string;
  start: number;
  end: number;
}): ChatSelectionDraft | null {
  const boundedStart = Math.max(0, Math.min(options.start, options.text.length));
  const boundedEnd = Math.max(boundedStart, Math.min(options.end, options.text.length));
  const selected = options.text.slice(boundedStart, boundedEnd);
  const leading = selected.length - selected.trimStart().length;
  const trailing = selected.length - selected.trimEnd().length;
  const start = boundedStart + leading;
  const end = boundedEnd - trailing;
  if (end <= start) return null;

  return {
    kind: "chat-message-range",
    messageId: options.messageId,
    messageAuthor: options.messageAuthor,
    exact: options.text.slice(start, end),
    prefix: options.text.slice(Math.max(0, start - 80), start),
    suffix: options.text.slice(end, Math.min(options.text.length, end + 80)),
    start,
    end
  };
}

export function resolveChatAnchorRange(
  text: string,
  anchor: ChatSelectionDraft
): { start: number; end: number } | null {
  if (text.slice(anchor.start, anchor.end) === anchor.exact) {
    return { start: anchor.start, end: anchor.end };
  }

  const candidates: number[] = [];
  let index = text.indexOf(anchor.exact);
  while (index >= 0) {
    candidates.push(index);
    index = text.indexOf(anchor.exact, index + Math.max(1, anchor.exact.length));
  }
  if (candidates.length === 0) return null;

  const scored = candidates
    .map((start) => {
      const prefix = text.slice(Math.max(0, start - anchor.prefix.length), start);
      const suffix = text.slice(start + anchor.exact.length, start + anchor.exact.length + anchor.suffix.length);
      let score = -Math.abs(start - anchor.start);
      if (anchor.prefix && prefix.endsWith(anchor.prefix)) score += 10000;
      if (anchor.suffix && suffix.startsWith(anchor.suffix)) score += 10000;
      return { start, score };
    })
    .sort((a, b) => b.score - a.score);
  const start = scored[0].start;
  return { start, end: start + anchor.exact.length };
}

export function chatThreadRanges(messageId: string, text: string, threads: ReviewThread[]) {
  return threads
    .flatMap((thread) => {
      if (thread.anchor.kind !== "chat-message-range" || thread.anchor.messageId !== messageId) return [];
      const range = resolveChatAnchorRange(text, thread.anchor);
      return range ? [{ ...range, thread }] : [];
    })
    .sort((a, b) => a.start - b.start || a.end - b.end)
    .filter((range, index, ranges) => index === 0 || range.start >= ranges[index - 1].end);
}
