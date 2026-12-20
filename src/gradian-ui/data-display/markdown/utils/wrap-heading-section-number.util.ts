/**
 * URS/SOP headings like "2- Objective" / "5-4- Acceptance Criteria" reverse in RTL
 * (`Objective -2`) because the number+hyphen is a weak bidi run. Isolate the id
 * with `dir="ltr"` — never reverse digit order (that produces `-2-4 Process Flow`).
 */
const LEADING_SECTION_NUMBER_RE = /^(\d+(?:-\d+)*-)\s+(\S.*)$/;

export function splitLeadingSectionNumber(
  text: string,
): { number: string; title: string } | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const match = LEADING_SECTION_NUMBER_RE.exec(trimmed);
  if (!match) return null;
  return { number: match[1], title: match[2] };
}
