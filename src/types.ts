export interface DocVersion {
  id: string; // unique checkpoint identifier
  updatedAt: string; // ISO String format
  title: string;
  content: string;
  author: string; // client nickname/originator
  label?: string; // e.g. "Auto-save", "Manual Checkpoint"
}

export interface MarkdownDoc {
  id: string;
  title: string;
  content: string;
  tags: string[];
  updatedAt: string; // ISO String format
  createdAt: string; // ISO String format
  history: DocVersion[];
}

export interface GrammarIssue {
  original: string;
  suggested: string;
  explanation: string;
  type: "error" | "warning" | "style";
}

export interface SyncSettings {
  isSyncEnabled: boolean;
  roomId: string;
  encryptionKey: string;
  lastSyncedAt: string | null;
  nickname: string;
}

export interface EditorSettings {
  previewMode: "split" | "edit" | "preview";
  showLineNumbers: boolean;
  isAutosaveActive: boolean;
  isAutocompleteActive: boolean;
  isGrammarActive: boolean;
  isDarkMode: boolean;
  typingDelayMs: number;
}
