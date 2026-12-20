export type BookmarkKey = 'schema' | 'record' | 'dashboard' | 'business';

export interface BookmarkLabelMetadata {
  schemaId?: string;
  instanceId?: string;
  dashboardId?: string;
  /** First segment under `/business/:area` (e.g. scm). */
  businessArea?: string;
  /** Optional nested path under `/business/:area/...`. */
  businessPath?: string;
  icon?: string;
  subtitle?: string;
  /** Multilingual label snapshot so bookmarks stay translated after language switches. */
  labelTranslations?: Array<Record<string, string>>;
}

export interface UserBookmark {
  id: string;
  bookmarkKey: BookmarkKey;
  fullUrl: string;
  userId: string;
  label: string;
  labelMetadata?: BookmarkLabelMetadata | null;
  sortOrder: number;
  bookmarkedAt: string;
  bookmarkedBy: string;
  unbookmarkedAt?: string | null;
  unbookmarkedBy?: string | null;
  updatedAt: string;
}

export interface BookmarkToggleResult {
  isBookmarked: boolean;
  bookmark: UserBookmark | null;
}

export interface BookmarkStatusResult {
  isBookmarked: boolean;
  bookmark: UserBookmark | null;
}

export interface BookmarkRouteMatch {
  key: BookmarkKey;
  params: Record<string, string>;
  definition: BookmarkRouteDefinition;
}

export interface BookmarkRouteDefinition {
  key: BookmarkKey;
  pattern: string;
  label: Array<Record<string, string>> | Record<string, string>;
  icon: string;
}
