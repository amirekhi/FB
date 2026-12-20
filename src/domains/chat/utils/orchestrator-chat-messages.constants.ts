/** Canonical English orchestrator guidance strings (persisted in run metadata / API responses). */

export const ORCHESTRATOR_PLAN_MESSAGE_VARIANTS = [
  "I've created a plan. Review and approve the todos to proceed.",
  "I've created a plan. Please review and approve the todos to proceed.",
] as const;

export const ORCHESTRATION_RUN_FAILED_MESSAGE =
  'The orchestration run failed. Please adjust your request or try again with a simpler goal.' as const;
