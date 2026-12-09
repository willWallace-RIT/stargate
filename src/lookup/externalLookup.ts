import type { SecurityConfig } from "../security/keys.js";

export type DomainName =
  | "code"
  | "homework_and_coursework"
  | "books_and_library"
  | "social_etymology"
  | "tv_movies_games";

export type LookupCoverageStatus = "COMPLETE" | "PARTIAL" | "UNAVAILABLE";

export interface PointCounterpointClaim {
  claimId: string;
  originConcept: string;
  supportingSignals: number;
  counterSignals: number;
}

export interface PersonRecordBundle {
  personId: string;
  codeArtifacts: Array<{
    artifactId: string;
    hasManualAuthorshipProof?: boolean;
    linesOfCode?: number;
  }>;
  courseworkItems: Array<{
    itemId: string;
    completedManually?: boolean;
    verifiedAcademicRecord?: boolean;
  }>;
  bookSignals: Array<{
    bookId: string;
    fromLibraryRecord: boolean;
    factualClaimsExtracted: number;
    verifiedFactualMatches: number;
  }>;
  socialEtymologyClaims: PointCounterpointClaim[];
  mediaExposure: Array<{
    mediaId: string;
    medium: "tv" | "movie" | "video_game";
    engagementDepth: "referenced" | "played_or_watched" | "completed";
  }>;
}

export interface ExternalLookupResponse {
  personId: string;
  coverageStatus: LookupCoverageStatus;
  availableDomains: DomainName[];
  redactedOrRestrictedNotes: string[];
  bundle: PersonRecordBundle | null;
}

export interface FastPersonLookupProvider {
  fetchPersonRecord(
    personId: string,
    timeoutMs: number,
    security?: SecurityConfig
  ): Promise<ExternalLookupResponse>;
}

export async function fetchPersonWithGuards(
  personId: string,
  provider: FastPersonLookupProvider,
  options?: { timeoutMs?: number; security?: SecurityConfig }
): Promise<ExternalLookupResponse> {
  const timeoutMs = options?.timeoutMs ?? 1500;

  try {
    return await provider.fetchPersonRecord(personId, timeoutMs, options?.security);
  } catch {
    return {
      personId,
      coverageStatus: "UNAVAILABLE",
      availableDomains: [],
      redactedOrRestrictedNotes: [
        "External lookup failed or timed out; returning explicit UNAVAILABLE status.",
      ],
      bundle: null,
    };
  }
}
