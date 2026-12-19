// The only categories a note can have. Shared by route validation, the service
// default and the schema guard, so the list lives in one place.
const CATEGORIES = ["Personal", "Work", "Study", "Ideas"];
const DEFAULT_CATEGORY = "Personal";

module.exports = { CATEGORIES, DEFAULT_CATEGORY };
