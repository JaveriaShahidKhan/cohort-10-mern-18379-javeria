import { describe, expect, test } from "vitest";
import { hasMeaningfulContent, validateNoteForSave } from "./noteValidation";

describe("note validation", () => {
  test("treats whitespace, empty HTML and invisible characters as empty", () => {
    for (const value of [
      "",
      "   ",
      "\n\t",
      "<p></p>",
      "<p><br></p>",
      "<p>&nbsp;</p>",
      "<p> \u200b </p>",
      "<script>alert(1)</script>",
    ]) {
      expect(hasMeaningfulContent(value), JSON.stringify(value)).toBe(false);
    }
  });

  test("accepts real text, including text inside formatting tags", () => {
    for (const value of ["hello", "<p>hello</p>", "<p>Hello <strong>team</strong></p>", "<ul><li>One</li></ul>"]) {
      expect(hasMeaningfulContent(value), JSON.stringify(value)).toBe(true);
    }
  });

  test("reports exactly what is missing", () => {
    expect(validateNoteForSave({ title: "", content: "" })).toEqual({
      valid: false,
      message: "Add a title and note content before saving.",
    });
    expect(validateNoteForSave({ title: "Plan", content: "<p><br></p>" })).toEqual({
      valid: false,
      message: "Add note content before saving.",
    });
    expect(validateNoteForSave({ title: "   ", content: "<p>Body</p>" })).toEqual({
      valid: false,
      message: "Add a title before saving.",
    });
    expect(validateNoteForSave({ title: "  Plan  ", content: "<p>Body</p>" })).toEqual({
      valid: true,
      message: "",
    });
  });
});
