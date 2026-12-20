// Subtle deterministic tone for a tag's small dot. Keeps tags distinguishable
// without turning the interface into a rainbow; colors are design tokens.
export function tagTone(tagId) {
  return Math.abs(Number(tagId) || 0) % 4;
}
