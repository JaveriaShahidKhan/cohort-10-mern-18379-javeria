import { Star } from "lucide-react";
import NoteCollectionPage from "../components/NoteCollectionPage";
import { getFavoriteNotes } from "../api/notes.api";
import { sortNotesBy } from "../utils/sortNotes";
import { NOTE_SORT_OPTIONS } from "../utils/viewPreference";

export default function Favorites() {
  return (
    <NoteCollectionPage
      title="Favorites"
      headerIcon={Star}
      fetchNotes={getFavoriteNotes}
      storageKey="notes.favorites.view"
      sortId="favorites-sort"
      searchLabel="Search favorite notes"
      loadingLabel="Loading your favorites..."
      errorTitle="Could not load your favorites"
      emptyTitle="No favorites yet"
      emptyMessage="Star a note and it will be saved here for quick access."
      collectionNoun="favorite notes"
      sortOptions={NOTE_SORT_OPTIONS}
      defaultSort="oldest"
      sortFunction={sortNotesBy}
      favoriteBehavior="remove"
      toolbarLabel="Favorites toolbar"
    />
  );
}
