// Fixed counter-questions; the AI may only choose which one to ask.
export const ASK_OPTIONS = {
  tow_weight: { question: 'Hur tungt släp ska bilen kunna dra?', key: 'tow', unit: 'kg', values: [750, 1000, 1500, 2000] },
  budget: { question: 'Ungefär vilken budget har ni?', key: 'budget', unit: 'kr', limit: 'Högst', values: [350000, 450000, 550000, 700000] },
  seats: { question: 'Hur många ska få plats i bilen?', key: 'seats', unit: 'platser', values: [5, 6, 7] },
  trip_range: { question: 'Hur långt vill ni kunna köra mellan laddningarna, enligt WLTP?', key: 'range', unit: 'km', values: [350, 450, 550, 650] },
};
