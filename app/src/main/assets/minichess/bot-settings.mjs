// Fixed, monotonic search budgets for the four visible bot presets.
export function botDepth(preset) {
  const depths = {1:7, 2:10, 3:13, 4:16};
  return depths[preset] ?? 10;
}
