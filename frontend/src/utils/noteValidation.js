const INVISIBLE_CHARS = /[\s\u00a0\u1680\u2000-\u200d\u2028\u2029\u202f\u205f\u3000\ufeff]+/g;

function htmlToText(value) {
  if (typeof value !== "string") return "";

  if (typeof DOMParser !== "undefined") {
    const doc = new DOMParser().parseFromString(value, "text/html");
    doc.querySelectorAll("script, style").forEach((node) => node.remove());
    return doc.body?.textContent ?? "";
  }

  return value
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<[^>]*>/g, "");
}

// Mirrors backend/src/utils/noteContent.js so both sides agree on what counts
// as meaningful text: whitespace, empty HTML and invisible characters are empty.
export function hasMeaningfulContent(value) {
  return htmlToText(value).replace(INVISIBLE_CHARS, "").length > 0;
}

export function validateNoteForSave({ title, content } = {}) {
  const hasTitle = typeof title === "string" && title.trim().length > 0;
  const hasContent = hasMeaningfulContent(content);

  if (!hasTitle && !hasContent) {
    return { valid: false, message: "Add a title and note content before saving." };
  }
  if (!hasTitle) {
    return { valid: false, message: "Add a title before saving." };
  }
  if (!hasContent) {
    return { valid: false, message: "Add note content before saving." };
  }
  return { valid: true, message: "" };
}
