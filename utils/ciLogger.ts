/**
 * Structured CI log line: `[timestamp] [scope] message`.
 *
 * Ported verbatim from the V0 suite — call at every workflow-critical step
 * (auth, bootstrap chain, seed) so phase failures are readable in CI logs (§16).
 */
export function ciStep(scope: string, message: string): void {
  const ts = new Date().toISOString();
  console.log(`[${ts}] [${scope}] ${message}`);
}
