// A note only counts as having content when sanitized HTML still contains at
// least one visible character. Empty paragraphs, line breaks, non-breaking
// spaces and zero-width characters all count as empty.
const sanitizeHtml = require("sanitize-html");

const ONLY_EMPTY_CHARS = /[\s\u00a0\u1680\u2000-\u200d\u2028\u2029\u202f\u205f\u3000\ufeff]+/g;

function hasMeaningfulContent(value) {
  if (typeof value !== "string") return false;
  const text = sanitizeHtml(value, { allowedTags: [], allowedAttributes: {} });
  return text.replace(ONLY_EMPTY_CHARS, "").length > 0;
}

module.exports = { hasMeaningfulContent };
