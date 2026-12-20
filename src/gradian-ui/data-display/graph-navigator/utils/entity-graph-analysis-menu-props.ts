/* lean stand-in — graph analysis UI excluded from form-builder app */

export type EntityGraphAnalysisMenuProps = {
  enabled?: boolean;
  onOpen?: () => void;
};

export function getEntityGraphAnalysisMenuProps(
  _opts?: unknown,
): EntityGraphAnalysisMenuProps {
  return { enabled: false };
}

export function useEntityGraphAnalysisMenuProps(
  _opts?: unknown,
): EntityGraphAnalysisMenuProps {
  return { enabled: false };
}

export function hasEntityGraphAnalysisMenuItem(
  props?: EntityGraphAnalysisMenuProps | null,
): boolean {
  return Boolean(props?.enabled);
}
