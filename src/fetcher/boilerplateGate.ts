export interface DraftFunctionSpec {
  name: string;
  source: string;
  usesUnverifiedApis?: boolean;
}

export interface CivilianCapabilityContext {
  knownModules: string[];
  knownFactsAndConstraints: string[];
  hasProvenPriorCapability: boolean;
}

export interface FunctionRewritePlan {
  name: string;
  strategy: "KEEP" | "REWRITE_FROM_KNOWN_INFO" | "GLUE_KNOWN_MODULES";
  rationale: string;
  rewritePromptOrStub: string;
}

export interface FetcherGateResult {
  canEmitFullBoilerplate: boolean;
  selectedMode: "BOILERPLATE" | "GLUE_CODE" | "KNOWN_INFO_REWRITE";
  plans: FunctionRewritePlan[];
}

/**
 * Civilian-sector frontend gate: takes prompt + initial function drafts, checks
 * whether boilerplate is viable from known information/proof, and emits targeted
 * function rewrites or glue-code plans when boilerplate is not viable.
 */
export function planCivilianCodeGeneration(
  prompt: string,
  draftFunctions: DraftFunctionSpec[],
  ctx: CivilianCapabilityContext
): FetcherGateResult {
  let blockedCount = 0;

  const plans: FunctionRewritePlan[] = draftFunctions.map((fn) => {
    const needsFallback =
      Boolean(fn.usesUnverifiedApis) ||
      (!ctx.hasProvenPriorCapability && fn.source.trim().length > 350);

    if (!needsFallback) {
      return {
        name: fn.name,
        strategy: "KEEP",
        rationale: "Fits known context and capability bounds.",
        rewritePromptOrStub: fn.source,
      };
    }

    blockedCount += 1;

    if (ctx.knownModules.length > 0) {
      return {
        name: fn.name,
        strategy: "GLUE_KNOWN_MODULES",
        rationale: "Boilerplate unavailable/unproven; compose glue code over known modules.",
        rewritePromptOrStub: `// Glue ${fn.name} using [${ctx.knownModules.join(", ")}] for: ${prompt}`,
      };
    }

    return {
      name: fn.name,
      strategy: "REWRITE_FROM_KNOWN_INFO",
      rationale: "Boilerplate not viable; rewrite strictly from known info and explicit constraints.",
      rewritePromptOrStub: `// Rewrite ${fn.name} using known facts: [${ctx.knownFactsAndConstraints.join("; ")}]`,
    };
  });

  const canEmitFullBoilerplate = blockedCount === 0 && ctx.hasProvenPriorCapability;
  const selectedMode: FetcherGateResult["selectedMode"] = canEmitFullBoilerplate
    ? "BOILERPLATE"
    : ctx.knownModules.length > 0
      ? "GLUE_CODE"
      : "KNOWN_INFO_REWRITE";

  return {
    canEmitFullBoilerplate,
    selectedMode,
    plans,
  };
}
