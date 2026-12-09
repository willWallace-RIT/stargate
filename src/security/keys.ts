// ============================================================================
// SECURE KEYS & CREDENTIALS MODULE
// ============================================================================
// Load secrets at runtime from environment variables or a secret manager.
// Never commit raw keys or tokens into source control.

export interface SecurityConfig {
  queryServiceApiKey?: string;
  payloadSigningKeyId?: string;
  workGraphServiceKey?: string;
  allowUnauthenticatedLocalMock?: boolean;
}

export function loadSecurityConfigFromEnv(
  env: Record<string, string | undefined> = process.env
): SecurityConfig {
  return {
    // TASKFORCE_QUERY_API_KEY: token for the assumed fast per-person lookup service
    queryServiceApiKey: env.TASKFORCE_QUERY_API_KEY,
    // EVIDENCE_SIGNING_SECRET_ID: key identifier used by external signer/KMS
    payloadSigningKeyId: env.EVIDENCE_SIGNING_SECRET_ID,
    // WORK_GRAPH_SERVICE_KEY: scoped credential for isolated milestone/associate module
    workGraphServiceKey: env.WORK_GRAPH_SERVICE_KEY,
    allowUnauthenticatedLocalMock: env.ALLOW_UNAUTHENTICATED_LOCAL_MOCK === "true",
  };
}
