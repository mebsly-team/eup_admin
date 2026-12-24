import {
  IHomeMessageKind,
  IHomeMessageShop,
  IHomeMessageFrequency,
} from 'src/types/home-message';

export const KINDS: Record<IHomeMessageKind, { label: string; hint: string; icon: string }> = {
  promotion: {
    label: 'Reclame',
    hint: 'Aanbieding of actie, in de kleur van de webshop',
    icon: 'solar:tag-price-bold',
  },
  announcement: {
    label: 'Mededeling',
    hint: 'Nieuws of openingstijden, rustig op wit',
    icon: 'solar:bell-bing-bold',
  },
  warning: {
    label: 'Waarschuwing',
    hint: 'Storing of vertraging, met gele balk',
    icon: 'solar:danger-triangle-bold',
  },
};

export const SHOPS: Record<IHomeMessageShop, string> = {
  both: 'Beide webshops',
  kooptop: 'Kooptop',
  europowerbv: 'Europower',
};

export const FREQUENCIES: Record<IHomeMessageFrequency, string> = {
  once: 'Eén keer per bezoeker',
  daily: 'Eén keer per dag',
  session: 'Bij elk bezoek',
};

// The API's rule (home_messages/models.py, validate_link).
export const isValidLink = (value: string) => !value || /^(\/(?![/\\])|https:\/\/)\S*$/i.test(value);

// The API answers with { field: [messages] } or { detail }.
export const errorText = (error: any, fallback: string) => {
  if (error && typeof error === 'object') {
    const first = Object.values(error).find((value) => Array.isArray(value)) as string[] | undefined;
    if (first?.length) return String(first[0]);
  }
  return error?.detail || fallback;
};
