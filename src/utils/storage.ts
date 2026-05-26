import { MarkdownDoc, EditorSettings, SyncSettings } from "../types";

const DOCS_KEY = "prism_markdown_docs";
const ACTIVE_DOC_ID_KEY = "prism_markdown_active_id";
const SETTINGS_KEY = "prism_markdown_settings";
const SYNC_KEY = "prism_markdown_sync";

const INITIAL_WELCOME_CONTENT = `# Welcome to your Markdown Workspace! 🌟

This is a **realtime, offline-first Markdown editor and viewer** designed for high-performance writing and technical note-taking, featuring side-by-side previewing, syntax highlighting, and Mermaid visualizations.

---

## 🚀 Key Features

1. **🔒 Secure Cloud Sync with E2EE**: Synced rooms are completely encrypted on your machine using standard **AES-256-GCM** before uploading. No one can see your documents without your custom secret key!
2. **🧙 Smart AI Co-Writer**: Integrated tools for **Grammar Proofreading** and fast **Smart Continuation/Autocomplete** (powered by Gemini).
3. **📊 Interactive Diagrams**: Render dynamic flowcharts and graphs in-situ using standard **Mermaid** blocks.
4. **🕰️ Robust Version Control**: Track structural history checkpoints. Save manually, or configure seamless autosaving to go back in time!
5. **🏷️ Intuitive Tagging**: Group files dynamically with custom categorical tags.

---

## 🛠️ Quick Formatting Guide

### 1. GitHub Flavored Markdown (GFM) Tasks & Tables

- [x] Create secure End-to-End Cryptography module
- [ ] Run spelling inspection on the text draft
- [ ] Invite team members to sync room

| Platform | Capabilities | Status |
| :--- | :---: | ---: |
| Server-Side Service | Gemini Integration | Active ✅ |
| Client-Side Storage | Offline Indexed Cache | Stable 💾 |
| Cryptography Hub | AES-GCM-256 Keys | Enabled 🔑 |

### 2. Mermaid Diagram rendering directly inside:

\`\`\`mermaid
graph TD
    A[Write Markdown Text] --> B{AI Co-Writer Active?}
    B -- Yes --> C[Grammar & Autocomplete Checks]
    B -- No --> D[Immediate Local Storage Save]
    C --> D
    D --> E[Encrypt Payload with Passphrase]
    E --> F[Push to Cloud Sync server]
    F --> G((Collaborator Receives Data))
\`\`\`

---

## ⌨️ Integrated Keyboard Shortcuts

- \`Ctrl + S\` / \`Cmd + S\`: Trigger Manual Checkpoint
- \`Ctrl + P\` / \`Cmd + P\`: Toggle Side-by-Side View
- \`Tab\`: Trigger Smart AI Autocomplete Suggestions
- \`Ctrl + Space\`: Run AI Assistant Grammar Audit
- \`Ctrl + B\`: Bold highlighted text

Feel free to delete this welcome document or edit it to start writing!
`;

export function getLocalDocs(): MarkdownDoc[] {
  try {
    const raw = localStorage.getItem(DOCS_KEY);
    if (!raw) {
      const defaultDoc: MarkdownDoc = {
        id: "default-doc-1",
        title: "Welcome & Guide",
        content: INITIAL_WELCOME_CONTENT,
        tags: ["guide", "markdown", "tutorial"],
        updatedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        history: [
          {
            id: "ver-1",
            updatedAt: new Date().toISOString(),
            content: INITIAL_WELCOME_CONTENT,
            title: "Welcome & Guide",
            author: "System Generator",
            label: "Template Seeding"
          }
        ]
      };
      saveLocalDocs([defaultDoc]);
      return [defaultDoc];
    }
    return JSON.parse(raw);
  } catch (error) {
    console.error("Failed to load local documents", error);
    return [];
  }
}

export function saveLocalDocs(docs: MarkdownDoc[]) {
  try {
    localStorage.setItem(DOCS_KEY, JSON.stringify(docs));
  } catch (error) {
    console.error("Failed to save local documents", error);
  }
}

export function getActiveDocId(): string {
  const stored = localStorage.getItem(ACTIVE_DOC_ID_KEY);
  if (!stored) {
    const docs = getLocalDocs();
    if (docs.length > 0) {
      saveActiveDocId(docs[0].id);
      return docs[0].id;
    }
    return "";
  }
  return stored;
}

export function saveActiveDocId(id: string) {
  localStorage.setItem(ACTIVE_DOC_ID_KEY, id);
}

export const DEFAULT_EDITOR_SETTINGS: EditorSettings = {
  previewMode: "split",
  showLineNumbers: true,
  isAutosaveActive: true,
  isAutocompleteActive: true,
  isGrammarActive: true,
  isDarkMode: true,
  typingDelayMs: 600
};

export function getEditorSettings(): EditorSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) {
      return DEFAULT_EDITOR_SETTINGS;
    }
    return { ...DEFAULT_EDITOR_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_EDITOR_SETTINGS;
  }
}

export function saveEditorSettings(settings: EditorSettings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export const DEFAULT_SYNC_SETTINGS: SyncSettings = {
  isSyncEnabled: false,
  roomId: "",
  encryptionKey: "",
  lastSyncedAt: null,
  nickname: "Writer"
};

export function getSyncSettings(): SyncSettings {
  try {
    const raw = localStorage.getItem(SYNC_KEY);
    if (!raw) {
      return DEFAULT_SYNC_SETTINGS;
    }
    return { ...DEFAULT_SYNC_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SYNC_SETTINGS;
  }
}

export function saveSyncSettings(settings: SyncSettings) {
  localStorage.setItem(SYNC_KEY, JSON.stringify(settings));
}
