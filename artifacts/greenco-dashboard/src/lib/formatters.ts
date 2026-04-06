export function formatPercent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US').format(value);
}

export function getSemaphoreColor(fillRate: number): "green" | "amber" | "red" {
  if (fillRate >= 0.90) return "green";
  if (fillRate >= 0.75) return "amber";
  return "red";
}
