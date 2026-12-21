// The only categories a note can have. Shared by route validation and the
// service, so the list lives in one place. A note may also have no category
// (stored as NULL); "No Category" is the editor label for that state.
const CATEGORIES = ["Personal", "Work", "Study", "Ideas"];
const DEFAULT_CATEGORY = "Personal";

module.exports = { CATEGORIES, DEFAULT_CATEGORY };
