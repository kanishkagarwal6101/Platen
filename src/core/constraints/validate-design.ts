import type { Keepout } from "../catalogue/product-config";
import type { Design, DesignElement, DesignTrim } from "../layout/design";
import {
  elementCorners,
  keepoutRect,
  pointInSafeArea,
  polygonOverlapsRect,
} from "./geometry";

export type ConstraintRules = {
  safeMm: number;
  keepouts: readonly Keepout[];
};

export type ConstraintIssue = {
  elementId: string;
  code: "OUTSIDE_SAFE" | "ON_KEEPOUT";
  message: string;
};

export type ValidateDesignResult =
  | { ok: true }
  | { ok: false; issues: ConstraintIssue[] };

export function elementConstraintIssues(
  element: DesignElement,
  trim: DesignTrim,
  rules: ConstraintRules,
): ConstraintIssue[] {
  const issues: ConstraintIssue[] = [];
  const corners = elementCorners(element);
  const outside = corners.some(
    (corner) => !pointInSafeArea(corner, trim, rules.safeMm),
  );
  if (outside) {
    issues.push({
      elementId: element.id,
      code: "OUTSIDE_SAFE",
      message: `${element.name} sits outside the safe area.`,
    });
  }

  const onKeepout = rules.keepouts.some((keepout) => {
    const rect = keepoutRect(keepout, trim.w, trim.h);
    return (
      corners.some(
        (corner) =>
          corner.xMm >= rect.xMm &&
          corner.xMm <= rect.xMm + rect.wMm &&
          corner.yMm >= rect.yMm &&
          corner.yMm <= rect.yMm + rect.hMm,
      ) || polygonOverlapsRect(corners, rect)
    );
  });
  if (onKeepout) {
    issues.push({
      elementId: element.id,
      code: "ON_KEEPOUT",
      message: `${element.name} covers a keep-out.`,
    });
  }
  return issues;
}

export function elementIsPrintable(
  element: DesignElement,
  trim: DesignTrim,
  rules: ConstraintRules,
): boolean {
  return elementConstraintIssues(element, trim, rules).length === 0;
}

/** Server and browser share this check so unprintable artwork cannot be saved. */
export function validateDesign(
  design: Design,
  rules: ConstraintRules,
): ValidateDesignResult {
  const issues: ConstraintIssue[] = [];
  for (const element of design.elements) {
    issues.push(...elementConstraintIssues(element, design.trim, rules));
  }
  if (issues.length > 0) {
    return { ok: false, issues };
  }
  return { ok: true };
}
