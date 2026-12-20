/**
 * Marker inserted before a temporary ``` close while markdown is still streaming.
 * Completed fences never include this; CodeComponent uses it to defer Mermaid/etc.
 */
export const STREAMING_INCOMPLETE_FENCE_MARKER = '%%GRADIAN_STREAMING_INCOMPLETE_FENCE%%';

/** Close an open fence for progressive parse, tagging it as not-yet-complete. */
export function appendStreamingIncompleteFenceClose(content: string): string {
  return `${content}\n${STREAMING_INCOMPLETE_FENCE_MARKER}\n\`\`\``;
}

export function hasStreamingIncompleteFenceMarker(code: string): boolean {
  return code.includes(STREAMING_INCOMPLETE_FENCE_MARKER);
}

/** Remove the marker (and surrounding blank lines) before showing source in CodeViewer. */
export function stripStreamingIncompleteFenceMarker(code: string): string {
  if (!hasStreamingIncompleteFenceMarker(code)) return code;
  return code
    .split(/\r?\n/)
    .filter((line) => line.trim() !== STREAMING_INCOMPLETE_FENCE_MARKER)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/^\n+/, '')
    .replace(/\n+$/, '\n');
}
