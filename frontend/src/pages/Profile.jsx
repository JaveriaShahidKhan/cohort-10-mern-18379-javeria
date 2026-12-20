import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Check,
  ChevronRight,
  Download,
  FileJson,
  KeyRound,
  Loader2,
  LogOut,
  Pencil,
  ShieldCheck,
  Sparkles,
  Upload,
  UserRound,
} from "lucide-react";
import Alert from "../components/Alert";
import {
  AccountDetailsDialog,
  ChangePasswordDialog,
  DeleteAccountDialog,
  SecurityDialog,
} from "../components/ProfileDialogs";
import { useAuth } from "../context/AuthContext";
import { apiErrorMessage } from "../api/axiosInstance";
import * as authApi from "../api/auth.api";
import {
  MAX_IMPORT_FILE_BYTES,
  MAX_IMPORT_NOTES,
  exportNotes,
  getNotesStats,
  importNotes,
} from "../api/notes.api";

function avatarLetter(user) {
  const source = user?.name?.trim() || user?.email?.trim() || "";
  return source.charAt(0).toUpperCase() || "?";
}

function exportFilenameFromResponse(response) {
  const disposition = response?.headers?.["content-disposition"] || "";
  const match = disposition.match(/filename="?([^";]+)"?/i);
  if (match?.[1]) return match[1];
  return `notemind-notes-${new Date().toISOString().slice(0, 10)}.json`;
}

export default function Profile() {
  const { user, logout, updateUser } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [notesStats, setNotesStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState("");

  const [activeDialog, setActiveDialog] = useState(null);
  const [flash, setFlash] = useState("");

  const [aiEnabled, setAiEnabled] = useState(Boolean(user?.aiSuggestionsEnabled));
  const [aiSaving, setAiSaving] = useState(false);
  const [aiError, setAiError] = useState("");

  const [exporting, setExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState(null);

  const [dragging, setDragging] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState("");
  const [importResult, setImportResult] = useState(null);

  const loadStats = useCallback(async () => {
    setStatsLoading(true);
    setStatsError("");
    try {
      const stats = await getNotesStats();
      setNotesStats(stats);
    } catch {
      setStatsError("Could not load your note count.");
    } finally {
      setStatsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  useEffect(() => {
    setAiEnabled(Boolean(user?.aiSuggestionsEnabled));
  }, [user?.aiSuggestionsEnabled]);

  async function toggleAiSuggestions() {
    if (aiSaving) return;
    const next = !aiEnabled;
    setAiError("");
    setAiSaving(true);
    try {
      const updated = await authApi.updatePreferences({ aiSuggestionsEnabled: next });
      updateUser(updated);
      setAiEnabled(Boolean(updated.aiSuggestionsEnabled));
    } catch (error) {
      setAiError(apiErrorMessage(error));
    } finally {
      setAiSaving(false);
    }
  }

  function handleAccountUpdated(updatedUser) {
    updateUser(updatedUser);
  }

  function handleLogout() {
    logout();
    navigate("/login", { replace: true });
  }

  function handleAccountDeleted() {
    logout();
    navigate("/login", { replace: true });
  }

  async function handleExport() {
    if (exporting) return;
    setExporting(true);
    setExportStatus(null);
    try {
      const response = await exportNotes();
      const blob =
        response.data instanceof Blob
          ? response.data
          : new Blob([response.data], { type: "application/json" });
      const filename = exportFilenameFromResponse(response);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.rel = "noopener";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setExportStatus({ tone: "success", message: `Downloaded ${filename}.` });
    } catch (error) {
      setExportStatus({
        tone: "error",
        message:
          error?.response?.status === 401
            ? "Your session expired. Please sign in again."
            : "Couldn't export your notes right now. Please try again.",
      });
    } finally {
      setExporting(false);
    }
  }

  async function handleImportFile(file) {
    setImportError("");
    setImportResult(null);
    if (!file) return;

    const name = file.name || "";
    const isJsonName = name.toLowerCase().endsWith(".json");
    const isJsonType = file.type === "application/json" || file.type === "";
    if (!isJsonName || !isJsonType) {
      setImportError("Only JSON files can be imported.");
      return;
    }
    if (file.size > MAX_IMPORT_FILE_BYTES) {
      setImportError("This file is larger than 2 MB. Choose a smaller JSON file.");
      return;
    }

    let parsed;
    try {
      parsed = JSON.parse(await file.text());
    } catch {
      setImportError("That file is not valid JSON.");
      return;
    }

    const notes = Array.isArray(parsed) ? parsed : parsed?.notes;
    if (!Array.isArray(notes)) {
      setImportError('JSON must contain a "notes" array.');
      return;
    }
    if (notes.length === 0) {
      setImportError("This file does not contain any notes to import.");
      return;
    }
    if (notes.length > MAX_IMPORT_NOTES) {
      setImportError(`You can import at most ${MAX_IMPORT_NOTES} notes at a time.`);
      return;
    }

    setImporting(true);
    try {
      const result = await importNotes({ notes });
      setImportResult(result);
      if (result.importedCount > 0) loadStats();
    } catch (error) {
      setImportError(apiErrorMessage(error));
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  const noteCountLabel = statsLoading
    ? "…"
    : statsError
      ? "—"
      : String(notesStats?.total ?? 0);
  const noteCountWord =
    !statsLoading && !statsError && Number(notesStats?.total) === 1 ? "note" : "notes";

  return (
    <main className="page settings-page">
      <header className="settings-heading">
        <p className="eyebrow">Settings</p>
        <h1>
          Account &amp; Preferences<span className="settings-heading__dot">.</span>
        </h1>
      </header>

      {flash ? (
        <Alert tone="success">
          <span className="settings-flash">
            <Check size={16} aria-hidden="true" />
            {flash}
          </span>
        </Alert>
      ) : null}

      <div className="settings-grid">
        <aside className="settings-card profile-card" aria-label="Profile">
          <div className="profile-card__top">
            <div className="profile-card__identity">
              <span className="profile-card__avatar" aria-hidden="true">
                {avatarLetter(user)}
              </span>
              <div className="profile-card__meta">
                <h2>{user?.name || "Your account"}</h2>
                <p className="profile-card__email">{user?.email || "—"}</p>
              </div>
            </div>
            <button
              type="button"
              className="icon-button profile-card__edit"
              aria-label="Edit account details"
              title="Edit account details"
              onClick={() => setActiveDialog("account")}
            >
              <Pencil size={16} aria-hidden="true" />
            </button>
          </div>

          <div className="profile-card__notes" aria-live="polite">
            {statsError ? (
              <button type="button" className="profile-card__stat-retry" onClick={loadStats}>
                {statsError} Retry
              </button>
            ) : (
              <>
                <span className="profile-card__count">{noteCountLabel}</span>
                <span className="profile-card__count-label">{noteCountWord}</span>
              </>
            )}
          </div>

          <div className="profile-card__rows">
            <button type="button" className="profile-row" onClick={() => setActiveDialog("account")}>
              <span className="profile-row__icon" aria-hidden="true">
                <UserRound size={18} />
              </span>
              <span className="profile-row__copy">
                <span className="profile-row__title">Account details</span>
                <span className="profile-row__desc">Update your name and email address.</span>
              </span>
              <ChevronRight size={17} className="profile-row__arrow" aria-hidden="true" />
            </button>

            <button type="button" className="profile-row" onClick={() => setActiveDialog("password")}>
              <span className="profile-row__icon" aria-hidden="true">
                <KeyRound size={18} />
              </span>
              <span className="profile-row__copy">
                <span className="profile-row__title">Change password</span>
                <span className="profile-row__desc">Update the password for your account.</span>
              </span>
              <ChevronRight size={17} className="profile-row__arrow" aria-hidden="true" />
            </button>

            <button type="button" className="profile-row" onClick={() => setActiveDialog("security")}>
              <span className="profile-row__icon" aria-hidden="true">
                <ShieldCheck size={18} />
              </span>
              <span className="profile-row__copy">
                <span className="profile-row__title">Security &amp; Sessions</span>
                <span className="profile-row__desc">Active on this device</span>
              </span>
              <ChevronRight size={17} className="profile-row__arrow" aria-hidden="true" />
            </button>
          </div>

          <div className="profile-card__actions">
            <button type="button" className="btn btn--ghost profile-card__logout" onClick={handleLogout}>
              <LogOut size={16} aria-hidden="true" />
              Log out
            </button>
            <button
              type="button"
              className="settings-danger-link"
              onClick={() => setActiveDialog("delete")}
            >
              Delete account
            </button>
          </div>
        </aside>

        <div className="settings-column">
          <section className="settings-card ai-card" aria-labelledby="ai-suggestions-title">
            <div className="settings-card__head">
              <span className="settings-card__icon" aria-hidden="true">
                <Sparkles size={19} />
              </span>
              <div>
                <h2 id="ai-suggestions-title">AI Suggestions</h2>
                <p className="settings-card__sub">A quiet optional helper for new notes.</p>
              </div>
            </div>

            <div className="settings-toggle-row">
              <div className="settings-toggle-row__copy">
                <p id="ai-suggestions-label" className="settings-toggle-row__label">
                  Suggest tags and a title for new notes. Off means nothing is analysed.
                </p>
                <p className="settings-toggle-row__hint">
                  Saves your preference only. Automatic AI analysis is not enabled in this version.
                </p>
              </div>
              <div className="settings-toggle-row__control">
                {aiEnabled ? <span className="settings-pill">Enabled</span> : null}
                <button
                  type="button"
                  role="switch"
                  aria-checked={aiEnabled}
                  aria-label="AI suggestions"
                  aria-describedby="ai-suggestions-label"
                  className={`toggle${aiEnabled ? " toggle--on" : ""}`}
                  onClick={toggleAiSuggestions}
                  disabled={aiSaving}
                >
                  <span className="toggle__thumb" aria-hidden="true" />
                </button>
              </div>
            </div>

            {aiError ? <Alert tone="error">{aiError}</Alert> : null}
          </section>

          <section className="settings-card data-card" aria-labelledby="data-title">
            <div className="settings-card__head">
              <span className="settings-card__icon" aria-hidden="true">
                <FileJson size={19} />
              </span>
              <div>
                <h2 id="data-title">Export &amp; Import Data</h2>
                <p className="settings-card__sub">Your notes stay portable.</p>
              </div>
            </div>

            <div className="data-section">
              <div className="data-section__row">
                <div>
                  <h3>Export JSON</h3>
                  <p className="settings-hint">
                    Download all your notes as a JSON file, including tags and categories.
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn--outline"
                  onClick={handleExport}
                  disabled={exporting}
                >
                  {exporting ? (
                    <Loader2 size={16} className="spin" aria-hidden="true" />
                  ) : (
                    <Download size={16} aria-hidden="true" />
                  )}
                  {exporting ? "Exporting..." : "Export JSON"}
                </button>
              </div>
              {exportStatus ? <Alert tone={exportStatus.tone}>{exportStatus.message}</Alert> : null}
            </div>

            <div className="data-section data-section--import">
              <div className="data-section__row">
                <div>
                  <h3>Import JSON</h3>
                  <p className="settings-hint">
                    Imported notes are added as new copies — existing notes are never overwritten.
                  </p>
                </div>
              </div>

              <div
                className={`import-drop${dragging ? " import-drop--dragging" : ""}${importing ? " import-drop--busy" : ""}`}
                role="button"
                tabIndex={0}
                aria-label="Import JSON file"
                aria-disabled={importing}
                onClick={() => {
                  if (!importing) fileInputRef.current?.click();
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    if (!importing) fileInputRef.current?.click();
                  }
                }}
                onDragOver={(event) => {
                  event.preventDefault();
                  if (!importing) setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragging(false);
                  if (!importing) handleImportFile(event.dataTransfer?.files?.[0]);
                }}
              >
                <input
                  ref={fileInputRef}
                  id="import-json-input"
                  className="visually-hidden"
                  type="file"
                  accept=".json,application/json"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    handleImportFile(file);
                  }}
                  disabled={importing}
                  tabIndex={-1}
                />
                {importing ? (
                  <Loader2 size={22} className="spin import-drop__icon" aria-hidden="true" />
                ) : (
                  <Upload size={22} className="import-drop__icon" aria-hidden="true" />
                )}
                <div>
                  <p className="import-drop__title">
                    {importing ? "Importing notes..." : "Drag & drop a JSON file here"}
                  </p>
                  <p className="import-drop__hint">
                    or click to browse · JSON only · max 2 MB · up to {MAX_IMPORT_NOTES} notes
                  </p>
                </div>
              </div>

              {importError ? <Alert tone="error">{importError}</Alert> : null}
              {importResult ? (
                <div className="import-result" aria-live="polite">
                  <Alert tone={importResult.importedCount > 0 ? "success" : "error"}>
                    {importResult.importedCount > 0
                      ? importResult.failedCount === 0
                        ? `Imported ${importResult.importedCount} ${importResult.importedCount === 1 ? "note" : "notes"}.`
                        : `Imported ${importResult.importedCount} of ${importResult.totalCount} notes. ${importResult.failedCount} could not be imported.`
                      : `No notes were imported. ${importResult.failedCount} ${importResult.failedCount === 1 ? "note" : "notes"} failed validation.`}
                  </Alert>
                  {importResult.errors?.length > 0 ? (
                    <ul className="import-result__errors">
                      {importResult.errors.slice(0, 5).map((item) => (
                        <li key={item.index}>
                          Note {item.index + 1}: {item.message}
                        </li>
                      ))}
                      {importResult.errors.length > 5 ? (
                        <li>…and {importResult.errors.length - 5} more.</li>
                      ) : null}
                    </ul>
                  ) : null}
                </div>
              ) : null}
            </div>
          </section>
        </div>
      </div>

      <AccountDetailsDialog
        open={activeDialog === "account"}
        user={user}
        onClose={() => setActiveDialog(null)}
        onUpdated={handleAccountUpdated}
        onSuccess={setFlash}
      />
      <ChangePasswordDialog
        open={activeDialog === "password"}
        onClose={() => setActiveDialog(null)}
        onSuccess={setFlash}
      />
      <SecurityDialog open={activeDialog === "security"} onClose={() => setActiveDialog(null)} />
      <DeleteAccountDialog
        open={activeDialog === "delete"}
        onClose={() => setActiveDialog(null)}
        onDeleted={handleAccountDeleted}
      />
    </main>
  );
}
