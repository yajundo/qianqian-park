import raw from '../content/content.json';

export type ShapeVisual =
  | 'circle'
  | 'square'
  | 'triangle'
  | 'rectangle'
  | 'oval'
  | 'star'
  | 'heart'
  | 'diamond';

export type Visual =
  | { type: 'color'; value: string }
  | { type: 'shape'; shape: ShapeVisual; value: string }
  | { type: 'emoji'; value: string };

export type Item = {
  id: string;
  name: string;
  en: string;
  visual: Visual;
};

export type Category = {
  id: string;
  name: string;
  icon: string;
  color: string;
  soft: string;
  items: Item[];
};

export type Phrase = {
  text: string;
  file: string;
};

export type AppContent = {
  appName: string;
  categories: Category[];
  phrases: Record<'enterRecognize' | 'correct' | 'wrong' | 'complete' | 'rest' | 'warning', Phrase>;
};

export const content = raw as unknown as AppContent;
export const categories = content.categories;
export const phrases = content.phrases;
export const allItems = categories.flatMap((category) => category.items);
export const itemById = new Map(allItems.map((item) => [item.id, item]));
export const categoryById = new Map(categories.map((category) => [category.id, category]));
export const DEFAULT_CATEGORY_ID = categories[0]?.id ?? 'colors';

export function promptText(item: Item): string {
  return `找一找，哪个是${item.name}？`;
}

export function hintText(item: Item): string {
  return `这是${item.name}。`;
}
