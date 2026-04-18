export const sanitizeText = (value: string | null | undefined): string | undefined => {
  if (!value) {
    return undefined;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
};

export const uniqueStrings = (values: Array<string | undefined>): string[] => {
  const seen = new Set<string>();

  for (const value of values) {
    if (!value) {
      continue;
    }

    seen.add(value);
  }

  return Array.from(seen);
};

export const safeUrl = (value: string | null | undefined): string | undefined => {
  if (!value) {
    return undefined;
  }

  try {
    return new URL(value).toString();
  } catch {
    return undefined;
  }
};

export const extractYear = (value: string | undefined): number | undefined => {
  if (!value) {
    return undefined;
  }

  const yearMatch = value.match(/(19|20)\d{2}/);
  if (!yearMatch) {
    return undefined;
  }

  return Number(yearMatch[0]);
};
