import type { SecurityConfig } from "../security/keys.js";
import type {
  DomainName,
  ExternalLookupResponse,
  PersonRecordBundle,
} from "../lookup/externalLookup.js";

export interface DomainEvaluation {
  domain: DomainName;
  likelihood: number;
  confidence: number;
  sampleCount: number;
  summary: string;
}

export interface CentralEvaluationReport {
  personId: string;
  evaluatedAt: string;
  coverageStatus: ExternalLookupResponse["coverageStatus"];
  compositeLikelihood: number;
  overallConfidence: number;
  domains: Record<DomainName, DomainEvaluation>;
  separateCrossroadsModule: {
    moduleName: "work_associates_milestones_isolated";
    externalCoverageNote: string;
  };
}

function clamp01(n: number): number {
  if (Number.isNaN(n)) return 0;
  if (n < 0) return 0;
  if (n > 1) return 1;
  return Number(n.toFixed(4));
}

function evaluateCode(bundle: PersonRecordBundle): DomainEvaluation {
  const items = bundle.codeArtifacts;
  if (items.length === 0) {
    return {
      domain: "code",
      likelihood: 0,
      confidence: 0.1,
      sampleCount: 0,
      summary: "No code artifacts in bundle.",
    };
  }

  let weightedScore = 0;
  let totalWeight = 0;
  let proven = 0;

  for (const item of items) {
    const w = Math.min(1.5, Math.max(0.25, Math.log10((item.linesOfCode ?? 20) + 10)));
    const s = item.hasManualAuthorshipProof ? 0.85 : 0.35;
    if (item.hasManualAuthorshipProof) proven += 1;
    weightedScore += s * w;
    totalWeight += w;
  }

  return {
    domain: "code",
    likelihood: clamp01(weightedScore / Math.max(totalWeight, 1)),
    confidence: clamp01(0.25 + Math.min(0.65, items.length * 0.05)),
    sampleCount: items.length,
    summary: `${proven}/${items.length} artifacts carry manual authorship proof.`,
  };
}

function evaluateCoursework(bundle: PersonRecordBundle): DomainEvaluation {
  const items = bundle.courseworkItems;
  if (items.length === 0) {
    return {
      domain: "homework_and_coursework",
      likelihood: 0,
      confidence: 0.1,
      sampleCount: 0,
      summary: "No coursework records in bundle.",
    };
  }

  let acc = 0;
  let manual = 0;
  for (const c of items) {
    let score = 0.25;
    if (c.verifiedAcademicRecord) score += 0.35;
    if (c.completedManually) {
      score += 0.35;
      manual += 1;
    }
    acc += clamp01(score);
  }

  return {
    domain: "homework_and_coursework",
    likelihood: clamp01(acc / items.length),
    confidence: clamp01(0.2 + Math.min(0.7, items.length * 0.04)),
    sampleCount: items.length,
    summary: `${manual}/${items.length} coursework records marked manually completed.`,
  };
}

function evaluateBooks(bundle: PersonRecordBundle): DomainEvaluation {
  const items = bundle.bookSignals;
  if (items.length === 0) {
    return {
      domain: "books_and_library",
      likelihood: 0,
      confidence: 0.1,
      sampleCount: 0,
      summary: "No book or library signals in bundle.",
    };
  }

  let acc = 0;
  let libCount = 0;
  for (const b of items) {
    const claims = Math.max(1, b.factualClaimsExtracted);
    const ratio = clamp01(b.verifiedFactualMatches / claims);
    const libBonus = b.fromLibraryRecord ? 0.12 : 0;
    if (b.fromLibraryRecord) libCount += 1;
    acc += clamp01(ratio * 0.88 + libBonus);
  }

  return {
    domain: "books_and_library",
    likelihood: clamp01(acc / items.length),
    confidence: clamp01(0.15 + Math.min(0.6, items.length * 0.05)),
    sampleCount: items.length,
    summary: `${libCount}/${items.length} book signals linked to library records.`,
  };
}

function evaluateSocialEtymology(bundle: PersonRecordBundle): DomainEvaluation {
  const claims = bundle.socialEtymologyClaims;
  if (claims.length === 0) {
    return {
      domain: "social_etymology",
      likelihood: 0,
      confidence: 0.1,
      sampleCount: 0,
      summary: "No joke/idea etymology point-counterpoint claims in bundle.",
    };
  }

  let sum = 0;
  for (const claim of claims) {
    const pos = Math.max(0, claim.supportingSignals);
    const neg = Math.max(0, claim.counterSignals);
    const denom = pos + neg + 1;
    sum += clamp01((pos - neg * 0.75 + 0.5 * denom) / (1.5 * denom));
  }

  return {
    domain: "social_etymology",
    likelihood: clamp01(sum / claims.length),
    confidence: clamp01(0.1 + Math.min(0.45, claims.length * 0.04)),
    sampleCount: claims.length,
    summary: `Evaluated ${claims.length} point-counterpoint etymology claims.`,
  };
}

function evaluateMedia(bundle: PersonRecordBundle): DomainEvaluation {
  const items = bundle.mediaExposure;
  if (items.length === 0) {
    return {
      domain: "tv_movies_games",
      likelihood: 0,
      confidence: 0.1,
      sampleCount: 0,
      summary: "No TV, movie, or video game entries in bundle.",
    };
  }

  const weights = {
    referenced: 0.35,
    played_or_watched: 0.7,
    completed: 1.0,
  } as const;

  const total = items.reduce((acc, item) => acc + weights[item.engagementDepth], 0);

  return {
    domain: "tv_movies_games",
    likelihood: clamp01(total / items.length),
    confidence: clamp01(0.2 + Math.min(0.6, items.length * 0.03)),
    sampleCount: items.length,
    summary: `Aggregated ${items.length} TV, movie, and video game records.`,
  };
}

export function runCentralEvaluation(
  lookup: ExternalLookupResponse,
  _security?: SecurityConfig
): CentralEvaluationReport {
  const bundle: PersonRecordBundle = lookup.bundle ?? {
    personId: lookup.personId,
    codeArtifacts: [],
    courseworkItems: [],
    bookSignals: [],
    socialEtymologyClaims: [],
    mediaExposure: [],
  };

  const domains: Record<DomainName, DomainEvaluation> = {
    code: evaluateCode(bundle),
    homework_and_coursework: evaluateCoursework(bundle),
    books_and_library: evaluateBooks(bundle),
    social_etymology: evaluateSocialEtymology(bundle),
    tv_movies_games: evaluateMedia(bundle),
  };

  const domainWeights: Record<DomainName, number> = {
    code: 0.3,
    homework_and_coursework: 0.25,
    books_and_library: 0.2,
    social_etymology: 0.15,
    tv_movies_games: 0.1,
  };

  let likelihoodAcc = 0;
  let confidenceAcc = 0;
  let weightSum = 0;

  for (const key of Object.keys(domainWeights) as DomainName[]) {
    const w = domainWeights[key];
    weightSum += w;
    likelihoodAcc += domains[key].likelihood * w;
    confidenceAcc += domains[key].confidence * w;
  }

  const coveragePenalty =
    lookup.coverageStatus === "COMPLETE"
      ? 1
      : lookup.coverageStatus === "PARTIAL"
        ? 0.75
        : 0.25;

  return {
    personId: lookup.personId,
    evaluatedAt: new Date().toISOString(),
    coverageStatus: lookup.coverageStatus,
    compositeLikelihood: clamp01(likelihoodAcc / weightSum),
    overallConfidence: clamp01((confidenceAcc / weightSum) * coveragePenalty),
    domains,
    separateCrossroadsModule: {
      moduleName: "work_associates_milestones_isolated",
      externalCoverageNote:
        "Separate algorithm boundary: work history, known associates, and milestone crossroads are isolated due to incomplete external visibility.",
    },
  };
}
