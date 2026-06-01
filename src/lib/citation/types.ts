export type CitationImageInput = {
  base64: string;
  mediaType: string;
  name?: string;
};

export type CitationRequestInput = {
  text: string;
  images: CitationImageInput[];
};

export type TodayParts = {
  zh: string;
  en: string;
};

export type CitationPrompt = {
  userPrompt: string;
  urls: string[];
  pageHints: string[];
};
