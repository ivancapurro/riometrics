import { formatArtStamp } from "./art-time";
import { VERIFICATION_LABEL } from "./constants";
import type { Verification, VerificationOutcome } from "./types";

export function formatVerificationLine(verification: Verification): string {
  const when = formatArtStamp(verification.at);
  return lineFor(verification.outcome, when);
}

function lineFor(outcome: VerificationOutcome, when: string): string {
  switch (outcome) {
    case "succeeded":
      return `${VERIFICATION_LABEL}: ${when} (ART)`;
    case "failed":
      return `${VERIFICATION_LABEL} falló: ${when} (ART)`;
    case "no-new-rows":
      return `${VERIFICATION_LABEL}: sin datos nuevos del INA (Inst. Nacional del Agua) (${when} ART)`;
    case "rejected-rows":
      return `${VERIFICATION_LABEL} con problemas: ${when} (ART)`;
    default: {
      const unexpected: never = outcome;
      return unexpected;
    }
  }
}
