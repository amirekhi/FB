/** Shared logic for ConfirmationMessage hard-confirmation gating. */
export function matchesHardConfirmationPhrase(input: string, phrase?: string): boolean {
  return !phrase?.trim() || input.trim() === phrase.trim();
}
