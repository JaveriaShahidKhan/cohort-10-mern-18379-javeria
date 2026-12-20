import { Clock3 } from "lucide-react";
import NoteCollectionPage from "../components/NoteCollectionPage";
import { getRecentNotes } from "../api/notes.api";
import sortRecentNotes from "../utils/sortRecentNotes";
import { RECENT_SORT_OPTIONS } from "../utils/viewPreference";

export default function Recent() {
  return (
    <NoteCollectionPage
      title="Recent Notes"
      headerIcon={Clock3}
      fetchNotes={getRecentNotes}
      storageKey="notes.recent.view"
      sortId="recent-sort"
      searchLabel="Search recent notes"
      loadingLabel="Loading recent notes..."
      errorTitle="Could not load recent notes"
      emptyTitle="No recently viewed notes"
      emptyMessage="Open a note and it will appear here, most recent first."
      collectionNoun="recent notes"
      sortOptions={RECENT_SORT_OPTIONS}
      defaultSort="viewed"
      sortFunction={sortRecentNotes}
      favoriteBehavior="toggle"
      toolbarLabel="Recent notes toolbar"
    />
  );
}
