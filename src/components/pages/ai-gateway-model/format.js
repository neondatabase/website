// Display helpers for catalog numbers. Context and output limits come from the
// catalog in tokens (1048576, 65536); prices come in USD per million tokens.

export const formatTokens = (tokens) => {
  if (typeof tokens !== 'number') return null;
  if (tokens >= 1000000) return `${Math.round(tokens / 1048576)}M`;
  if (tokens >= 1000) return `${Math.round(tokens / 1024)}K`;
  return String(tokens);
};

export const formatPricePerMillion = (price) => {
  if (typeof price !== 'number') return null;
  if (price === 0) return 'Free';
  const fixed = price.toFixed(2);
  const trimmed = fixed.endsWith('.00') ? fixed.slice(0, -3) : fixed;
  return `$${Number(fixed) === price ? trimmed : price}`;
};

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

// "2026-03" -> "March 2026"; "2026-11-18" -> "November 2026"
export const formatMonth = (value) => {
  if (typeof value !== 'string') return null;
  const [year, month] = value.split('-');
  const index = Number(month) - 1;
  if (!year || !MONTHS[index]) return null;
  return `${MONTHS[index]} ${year}`;
};

const INPUT_LABELS = { text: 'Text', image: 'Image', video: 'Video', audio: 'Audio', pdf: 'PDF' };

export const formatInputs = (inputs = []) =>
  inputs.map((input) => INPUT_LABELS[input] ?? input).join(', ');

const ENDPOINT_LABELS = {
  'chat/completions': 'Chat completions',
  gemini: 'Gemini (native)',
  'anthropic/messages': 'Anthropic Messages',
  'openai/responses': 'OpenAI Responses',
  embeddings: 'Embeddings',
};

export const formatEndpoints = (endpoints = []) =>
  endpoints.map((endpoint) => ENDPOINT_LABELS[endpoint] ?? endpoint).join(', ');
