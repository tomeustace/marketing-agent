/**
 * Product context for snap-flash and snap-recipe (used by qualifier and copywriter).
 */

import type { ProductContext } from '../types/copywriter.js';
import type { ProductContextId } from '../types/qualifier.js';

const PRODUCTS: Record<ProductContextId, ProductContext> = {
  'snap-flash': {
    id: 'snap-flash',
    name: 'Snap Flash',
    elevatorPitch: 'Flashcard and spaced repetition app for learners.',
    whenToRecommend: 'When the user wants spaced repetition, flashcards, or study tools.',
    link: 'https://example.com/snap-flash', // TODO: replace with real app store / web link
  },
  'snap-recipe': {
    id: 'snap-recipe',
    name: 'Snap Recipe',
    elevatorPitch: 'Recipe and meal planning app.',
    whenToRecommend: 'When the user wants recipe management, meal planning, or cooking organization.',
    link: 'https://example.com/snap-recipe', // TODO: replace with real link
  },
};

export function getProductContext(id: ProductContextId): ProductContext {
  const ctx = PRODUCTS[id];
  if (!ctx) throw new Error(`Unknown product: ${id}`);
  return ctx;
}
