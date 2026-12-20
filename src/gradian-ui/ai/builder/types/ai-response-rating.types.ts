export type AiResponseRatingTarget =
  | { kind: 'prompt'; id: string }
  | { kind: 'chat-message'; chatId: string; messageId: string };

export type PatchAiResponseRatingParams = {
  target: AiResponseRatingTarget;
  rating: number;
};

export type PatchAiResponseRatingResult = {
  rating: number;
};
