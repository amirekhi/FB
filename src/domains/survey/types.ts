export type SurveyStatus = 'draft' | 'published' | 'closed';

export type SurveyRecord = {
  id: string;
  title?: string | Array<Record<string, string>>;
  description?: string | Array<Record<string, string>>;
  backgroundUrl?: string;
  questions?: SurveyQuestionRow[];
  startDate?: string;
  dueDate?: string;
  status?: SurveyStatus | Array<{ id: string; label?: string }>;
  schemaAccessMappings?: unknown[];
  visibleToAllUsers?: boolean;
  anonymousResults?: boolean;
  createdBy?: string;
};

export type SurveyQuestionRow = {
  id?: string;
  key?: string;
  label?: string | Array<Record<string, string>>;
  componentType?: string;
  component?: string;
  order?: number;
  inactive?: boolean;
  enabled?: boolean;
  required?: boolean;
  validation?: { required?: boolean };
  options?: Array<{ id: string; label?: string }>;
  fieldConfig?: Record<string, unknown>;
  [key: string]: unknown;
};

export type SurveyResponseRecord = {
  id: string;
  surveyId?: Array<{ id: string; label?: string }> | { id: string } | string;
  surveyIdKey?: string;
  assignedTo?: Array<{ id: string; label?: string }>;
  assignedToUserId?: string;
  responseData?: Record<string, unknown>;
  status?: string | Array<{ id: string }>;
  submittedAt?: string;
  durationSeconds?: number;
  createdBy?: string;
};

export type SurveyDraft = {
  answers: Record<string, unknown>;
  startedAt: string;
  currentIndex: number;
  /** When true, the welcome intro slide has been dismissed. */
  welcomeComplete?: boolean;
};
