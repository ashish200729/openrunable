const fallback = 'The request could not be completed';
const remotePrefix = /^Error invoking remote method '[^']*': (?:[A-Za-z_$][\w$]*: )?/;
const errorClassPrefix = /^(?:[A-Za-z_$][\w$]*)?(?:Error|Exception): /;

/** Electron reports a rejected call as "Error invoking remote method 'x': SomeError: message". Keep only the message. */
export function messageOf(error: unknown): string {
  const raw = error instanceof Error ? error.message : '';
  const message = raw.replace(remotePrefix, '').replace(errorClassPrefix, '').trim() || fallback;
  return /[.!?]$/.test(message) ? message : `${message}.`;
}
