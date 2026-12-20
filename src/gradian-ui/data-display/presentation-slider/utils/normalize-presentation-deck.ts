import { PRESENTATION_DECK_VERSION, type PresentationDeckDocument, type PresentationSlide } from '../types/presentation-deck.types';

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

function defaultSlideId(index: number): string {
  return `slide-${index + 1}`;
}

export function normalizePresentationDeck(doc: PresentationDeckDocument): PresentationDeckDocument {
  const deckId =
    doc.deck.id?.trim() ||
    slugify(typeof doc.deck.title === 'string' ? doc.deck.title : 'presentation') ||
    'presentation';

  const slides: PresentationSlide[] = (doc.slides ?? []).map((slide, index) => {
    const id = slide.id?.trim() || defaultSlideId(index);
    const caption =
      slide.caption?.trim() ||
      slide.title?.trim() ||
      `Slide ${index + 1}`;
    return {
      ...slide,
      id,
      caption,
      order: typeof slide.order === 'number' ? slide.order : index,
    };
  });

  slides.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  return {
    version: PRESENTATION_DECK_VERSION,
    deck: {
      ...doc.deck,
      id: deckId,
      theme: {
        preset: 'gamma',
        autoLayout: true,
        gradientStyle: 'mesh',
        cardStyle: 'glass',
        cardRoundness: 16,
        visualDensity: 'medium',
        ...doc.deck.theme,
      },
    },
    slides,
  };
}
