// Route helpers of the Stats section. Exercise ids carry ':' and other reserved characters
// ('bundled:Barbell_Bench_Press_-_Medium_Grip'), so they are escaped into the URL and read back.

/** The route of an exercise's history page. */
export function exerciseHistoryPath(exerciseId: string): string {
  return `/exercises/${encodeURIComponent(exerciseId)}`;
}

/**
 * The exercise id in a route parameter, or null when there is none or the escape is malformed.
 * wouter decodes the location with `decodeURI`, which leaves '%3A' encoded, so this second decode
 * is what restores the id. `decodeURIComponent` throws on a malformed escape; that is a bad link,
 * not an error to surface.
 */
export function exerciseIdFromParam(raw: string | undefined): string | null {
  if (raw === undefined || raw === '') return null;
  try {
    const decoded = decodeURIComponent(raw);
    return decoded === '' ? null : decoded;
  } catch {
    return null;
  }
}
