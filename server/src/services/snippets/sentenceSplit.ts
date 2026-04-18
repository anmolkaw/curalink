const sanitize = (text: string): string => text.replace(/\s+/g, ' ').trim();

export const sentenceSplit = (text: string): string[] => {
  const normalized = sanitize(text);

  if (!normalized) {
    return [];
  }

  return normalized
    .split(/(?<=[.!?])\s+(?=[A-Z0-9])/)
    .map((sentence) => sanitize(sentence))
    .filter((sentence) => sentence.length > 0);
};
