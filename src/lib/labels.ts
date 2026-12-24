import type { Finding, ProjectCategory, Severity } from '@/content/schema';

const CATEGORY_LABELS: Record<ProjectCategory, string> = {
  app: 'Apps',
  testing: 'Testing',
  automation: 'Automation',
};

export function categoryLabel(category: ProjectCategory): string {
  return CATEGORY_LABELS[category];
}

export const SEVERITY_ORDER: readonly Severity[] = [
  'critical',
  'serious',
  'high',
  'medium',
  'moderate',
  'low',
  'info',
];

/** Counts of the listed findings per severity, most severe first, zero counts omitted. */
export function severityCounts(findings: readonly Pick<Finding, 'severity'>[]) {
  return SEVERITY_ORDER.map((severity) => ({
    severity,
    count: findings.filter((f) => f.severity === severity).length,
  })).filter(({ count }) => count > 0);
}
