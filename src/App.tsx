import { useState, useEffect, useCallback, useRef } from "react";
import { 
  Sidebar, 
  MarkdownEditor, 
  MarkdownPreview, 
  GrammarCheckerPanel 
} from "./components";
import { 
  getLocalDocs, 
  saveLocalDocs, 
  getActiveDocId, 
  saveActiveDocId, 
  getEditorSettings, 
  saveEditorSettings, 
  getSyncSettings, 
  saveSyncSettings 
} from "./utils/storage";
import { encryptText, decryptText } from "./utils/crypto";
import { 
  MarkdownDoc, 
  EditorSettings, 
  SyncSettings, 
  GrammarIssue, 
  DocVersion 
} from "./types";
import { 
  Sparkles, FileText, Download, Printer, Settings, Eye, 
  EyeOff, CheckCircle, AlertTriangle, Key, Users, History, HelpCircle, Loader2, Menu
} from "lucide-react";

export default function App() {
  // Load local persistent states
  const [docs, setDocs] = useState<MarkdownDoc[]>([]);
  const [activeDocId, setActiveDocId] = useState<string>("");
  const [editorSettings, setEditorSettings] = useState<EditorSettings>(getEditorSettings());
  const [syncSettings, setSyncSettings] = useState<SyncSettings>(getSyncSettings());
  
  // Interactive Panel status states
  const [grammarIssues, setGrammarIssues] = useState<GrammarIssue[]>([]);
  const [isGrammarOpen, setIsGrammarOpen] = useState(false);
  const [isGrammarLoading, setIsGrammarLoading] = useState(false);
  
  const [autocompleteSuggestion, setAutocompleteSuggestion] = useState<string | null>(null);
  const [isAutocompleteLoading, setIsAutocompleteLoading] = useState(false);
  const cursorCoordinates = useRef<{ start: number } | null>(null);

  // Synchronizers and trackers
  const [syncProgress, setSyncProgress] = useState<"idle" | "syncing" | "success" | "error">("idle");
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

  // Mobile drawer options & responsive sizes
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isMobileSize, setIsMobileSize] = useState(false);

  useEffect(() => {
    const checkMobileWidth = () => {
      setIsMobileSize(window.innerWidth < 768);
    };
    checkMobileWidth();
    window.addEventListener("resize", checkMobileWidth);
    return () => window.removeEventListener("resize", checkMobileWidth);
  }, []);

  // Initialize and load local storage documents offline-first
  useEffect(() => {
    const loadedDocs = getLocalDocs();
    const activeId = getActiveDocId();
    setDocs(loadedDocs);
    if (activeId && loadedDocs.some(d => d.id === activeId)) {
      setActiveDocId(activeId);
    } else if (loadedDocs.length > 0) {
      setActiveDocId(loadedDocs[0].id);
      saveActiveDocId(loadedDocs[0].id);
    }
  }, []);

  const activeDoc = docs.find(d => d.id === activeDocId) || null;

  // Save docs array when updated
  useEffect(() => {
    if (docs.length > 0) {
      saveLocalDocs(docs);
    }
  }, [docs]);

  // Sync rooms short-polling scheduler (Realtime collaboration with offline recovery)
  useEffect(() => {
    if (!syncSettings.isSyncEnabled || !syncSettings.roomId || !syncSettings.encryptionKey) return;

    let active = true;
    const interval = setInterval(async () => {
      if (!active) return;
      await pullFromSyncRoom();
    }, 4500); // Poll for changes every 4.5s (smooth, container-safe polling rate)

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [syncSettings.isSyncEnabled, syncSettings.roomId, syncSettings.encryptionKey]);

  // Autosave scheduler
  useEffect(() => {
    if (!editorSettings.isAutosaveActive || !activeDoc) return;

    const timer = setTimeout(() => {
      createAutoCheckpoint();
    }, 15000); // Checkpoint version control auto check every 15s when inactive typing

    return () => clearTimeout(timer);
  }, [activeDoc?.content, editorSettings.isAutosaveActive]);

  // 1. Roll back content to selected historic check version
  const handleRestoreVersion = useCallback((version: DocVersion) => {
    if (!activeDoc) return;
    
    // Create pre-rollback backup checkpoint so users don't lose active edits
    const currentVersion: DocVersion = {
      id: "ver-" + Math.random().toString(36).substring(2, 9),
      updatedAt: new Date().toISOString(),
      content: activeDoc.content,
      title: activeDoc.title,
      author: syncSettings.nickname || "Local Writer",
      label: "Automated Pre-Rollback Checkpoint"
    };

    setDocs(prev => prev.map(doc => {
      if (doc.id === activeDoc.id) {
        return {
          ...doc,
          content: version.content,
          title: version.title,
          updatedAt: new Date().toISOString(),
          history: [currentVersion, ...doc.history].slice(0, 20) // cap to last 20 history checkpoints to protect LocalStorage capacity
        };
      }
      return doc;
    }));

    setSyncFeedback(`Restored version saved on ${new Date(version.updatedAt).toLocaleTimeString()}`);
    setTimeout(() => setSyncFeedback(null), 4000);
  }, [activeDoc, syncSettings.nickname]);

  // Create historic snapshot checkpoints (Version Control)
  const createAutoCheckpoint = useCallback((label: string = "Autosaved Draft") => {
    if (!activeDoc) return;

    // Skip if last checkpoint content is exactly the same to save memory
    const lastCheckpoint = activeDoc.history[0];
    if (lastCheckpoint && lastCheckpoint.content === activeDoc.content) return;

    const newSnapshot: DocVersion = {
      id: "ver-" + Math.random().toString(36).substring(2, 9),
      updatedAt: new Date().toISOString(),
      content: activeDoc.content,
      title: activeDoc.title,
      author: syncSettings.nickname || "Local Writer",
      label
    };

    setDocs(prev => prev.map(doc => {
      if (doc.id === activeDoc.id) {
        return {
          ...doc,
          history: [newSnapshot, ...doc.history].slice(0, 20)
        };
      }
      return doc;
    }));
  }, [activeDoc, syncSettings.nickname]);

  // 2. Client Side E2E encryption polling and synchronization
  const pullFromSyncRoom = async () => {
    if (!syncSettings.roomId || !syncSettings.encryptionKey) return;

    try {
      const response = await fetch(`/api/sync/rooms/${syncSettings.roomId}`);
      if (response.status === 404) return; // Room yet to initialize
      if (!response.ok) throw new Error("Sync status failure");

      const roomData = await response.json();
      if (!roomData.encryptedData) return;

      // Decrypt data with local password
      const decryptedJSON = await decryptText(roomData.encryptedData, syncSettings.encryptionKey);
      const parsedDocs: MarkdownDoc[] = JSON.parse(decryptedJSON);

      if (parsedDocs && Array.isArray(parsedDocs)) {
        // Simple conflict resolution: Merge non-conflict and update with newer versions
        setDocs(prev => {
          const mergedDocs = [...prev];
          parsedDocs.forEach(incoming => {
            const index = mergedDocs.findIndex(d => d.id === incoming.id);
            if (index === -1) {
              mergedDocs.push(incoming);
            } else {
              const localDoc = mergedDocs[index];
              const incomingTime = new Date(incoming.updatedAt).getTime();
              const localTime = new Date(localDoc.updatedAt).getTime();

              if (incomingTime > localTime) {
                // Incoming is newer, safely overwrite local state
                mergedDocs[index] = incoming;
              }
            }
          });
          return mergedDocs;
        });
        
        // Update sync timestamp
        setSyncSettings(prev => {
          const next = { ...prev, lastSyncedAt: new Date().toISOString() };
          saveSyncSettings(next);
          return next;
        });
      }
    } catch (err: any) {
      console.warn("Decrypt or merge synchronized rooms error:", err);
      // Let user know key is failing
      if (err.message?.includes("Incorrect")) {
        setSyncFeedback("Sync Fail: E2EE Secret Key mismatch");
      }
    }
  };

  // Push documents client-side encrypted payloads to room
  const pushToSyncRoom = async () => {
    if (!syncSettings.roomId || !syncSettings.encryptionKey || docs.length === 0) return;

    setSyncProgress("syncing");
    try {
      // Clean history before pushing to keep room payload optimized
      const cleanDocs = docs.map(d => ({
        ...d,
        history: [] // Keep history client-side only to save size and enhance speed
      }));

      const payloadString = JSON.stringify(cleanDocs);
      const encryptedHex = await encryptText(payloadString, syncSettings.encryptionKey);

      const response = await fetch(`/api/sync/rooms/${syncSettings.roomId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          encryptedData: encryptedHex
        })
      });

      if (!response.ok) throw new Error("Push to room rejected");

      setSyncProgress("success");
      setSyncSettings(prev => {
        const next = { ...prev, lastSyncedAt: new Date().toISOString() };
        saveSyncSettings(next);
        return next;
      });
      setTimeout(() => setSyncProgress("idle"), 2500);
    } catch (err) {
      console.error("Cloud syncing failed:", err);
      setSyncProgress("error");
      setTimeout(() => setSyncProgress("idle"), 2500);
    }
  };

  // Auto-push updates during offline-first autosaves or doc swaps
  useEffect(() => {
    if (syncSettings.isSyncEnabled && syncSettings.roomId && syncSettings.encryptionKey) {
      const timer = setTimeout(() => {
        pushToSyncRoom();
      }, 3000); // Buff updates slightly to prevent API rate hitting

      return () => clearTimeout(timer);
    }
  }, [docs, syncSettings.isSyncEnabled]);

  // Request room generation from backend
  const handleGenerateRoom = async () => {
    try {
      if (!syncSettings.encryptionKey.trim()) {
        setSyncFeedback("Provide an Encryption Key password first!");
        setTimeout(() => setSyncFeedback(null), 4000);
        return;
      }

      setSyncProgress("syncing");
      const sampleString = JSON.stringify([]);
      const encryptedHex = await encryptText(sampleString, syncSettings.encryptionKey);

      const response = await fetch("/api/sync/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ encryptedData: encryptedHex })
      });

      if (!response.ok) throw new Error("Could not create room");
      const data = await response.json();

      const nextSettings = {
        ...syncSettings,
        roomId: data.roomId,
        isSyncEnabled: true,
        lastSyncedAt: new Date().toISOString()
      };
      setSyncSettings(nextSettings);
      saveSyncSettings(nextSettings);
      setSyncProgress("success");
      setSyncFeedback(`Room Code generated: ${data.roomId}! Copied to settings.`);
      setTimeout(() => {
        setSyncProgress("idle");
        setSyncFeedback(null);
      }, 4000);
    } catch {
      setSyncProgress("error");
      setTimeout(() => setSyncProgress("idle"), 2000);
    }
  };

  // 3. AI Powered content additions
  const handleTriggerGrammar = async () => {
    if (!activeDoc || !activeDoc.content.trim()) return;

    setIsGrammarLoading(true);
    try {
      const response = await fetch("/api/gemini/grammar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: activeDoc.content })
      });

      if (!response.ok) throw new Error("AI coprocessor failed to respond");
      const data = await response.json();

      setGrammarIssues(data.results || []);
      setIsGrammarOpen(true);
    } catch (err: any) {
      console.error("Proofreader model issue:", err);
      setSyncFeedback(`AI Copywriter Error: ${err.message}`);
      setTimeout(() => setSyncFeedback(null), 5000);
    } finally {
      setIsGrammarLoading(false);
    }
  };

  // Replace text anomalies from grammar panel suggestions
  const handleApplyGrammarCorrection = (issue: GrammarIssue) => {
    if (!activeDoc) return;
    
    // Create pre-edit checkpoint
    createAutoCheckpoint("Pre-AI Grammar Cleanse");

    const text = activeDoc.content;
    if (text.includes(issue.original)) {
      // Replace only first occurrence to preserve syntax blocks
      const updatedValue = text.replace(issue.original, issue.suggested);
      handleUpdateContent(updatedValue);
      // Remote issue from stack
      setGrammarIssues(prev => prev.filter(i => i.original !== issue.original));
    } else {
      setSyncFeedback("Mismatch: Target error text not found in workspace anymore");
      setTimeout(() => setSyncFeedback(null), 3000);
    }
  };

  const handleTriggerAutocomplete = async (textBeforeCursor: string, cursorOffset: number) => {
    if (!editorSettings.isAutocompleteActive) return;

    cursorCoordinates.current = { start: cursorOffset };
    setIsAutocompleteLoading(true);
    try {
      const response = await fetch("/api/gemini/autocomplete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markdownBeforeCursor: textBeforeCursor })
      });

      if (!response.ok) throw new Error();
      const data = await response.json();
      if (data.autocomplete && data.autocomplete.trim()) {
        setAutocompleteSuggestion(data.autocomplete.trim());
      }
    } catch {
      // fail silently as it's inline suggestions
    } finally {
      setIsAutocompleteLoading(false);
    }
  };

  const handleAcceptAutocomplete = () => {
    if (!activeDoc || !autocompleteSuggestion || !cursorCoordinates.current) return;

    const offset = cursorCoordinates.current.start;
    const original = activeDoc.content;

    // Concat completion
    const updated = original.substring(0, offset) + " " + autocompleteSuggestion + original.substring(offset);
    handleUpdateContent(updated);

    // reset
    setAutocompleteSuggestion(null);
    cursorCoordinates.current = null;
  };

  // 4. Client state document operations
  const handleUpdateContent = (newText: string) => {
    if (!activeDoc) return;
    setDocs(prev => prev.map(d => {
      if (d.id === activeDoc.id) {
        return {
          ...d,
          content: newText,
          updatedAt: new Date().toISOString()
        };
      }
      return d;
    }));
  };

  const handleCreateNewDoc = () => {
    const newDocId = "doc-" + Math.random().toString(36).substring(2, 9);
    const newDoc: MarkdownDoc = {
      id: newDocId,
      title: "Untitled Document.md",
      content: "# New Document\n\nStart writing clean GFM prose...",
      tags: [],
      updatedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      history: []
    };

    setDocs(prev => [newDoc, ...prev]);
    setActiveDocId(newDocId);
    saveActiveDocId(newDocId);
    setAutocompleteSuggestion(null);
  };

  const handleDeleteDoc = (id: string) => {
    const nextDocs = docs.filter(d => d.id !== id);
    if (nextDocs.length === 0) return; // Prevent zero files
    setDocs(nextDocs);

    if (activeDocId === id) {
      const remainingId = nextDocs[0].id;
      setActiveDocId(remainingId);
      saveActiveDocId(remainingId);
    }
    setAutocompleteSuggestion(null);
  };

  const handleRenameDoc = (id: string, newTitle: string) => {
    setDocs(prev => prev.map(d => {
      if (d.id === id) {
        return { ...d, title: newTitle, updatedAt: new Date().toISOString() };
      }
      return d;
    }));
  };

  const handleUpdateTags = (id: string, tags: string[]) => {
    setDocs(prev => prev.map(d => {
      if (d.id === id) {
        return { ...d, tags, updatedAt: new Date().toISOString() };
      }
      return d;
    }));
  };

  const handleSelectDoc = (id: string) => {
    setActiveDocId(id);
    saveActiveDocId(id);
    setAutocompleteSuggestion(null);
  };

  // Download raw markdown files locally
  const handleDownloadFile = () => {
    if (!activeDoc) return;
    const blob = new Blob([activeDoc.content], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = activeDoc.title.endsWith(".md") ? activeDoc.title : `${activeDoc.title}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Browser Print trigger (creates incredible high-resolution PDF exports with print classes)
  const handleExportPDF = () => {
    window.print();
  };

  // Global settings changes
  const applySettings = (nextSettings: EditorSettings) => {
    setEditorSettings(nextSettings);
    saveEditorSettings(nextSettings);
  };

  const handleUpdateSyncSettings = (nextSync: SyncSettings) => {
    setSyncSettings(nextSync);
    saveSyncSettings(nextSync);
  };

  const effectivePreviewMode = isMobileSize && editorSettings.previewMode === "split" ? "edit" : editorSettings.previewMode;

  return (
    <div className="h-screen w-screen bg-[#0a0a0a] text-gray-200 flex flex-col p-4 overflow-hidden font-sans gap-3 relative">
      
      {/* Workspace Action Header (Styled as Bento Floating Bar) */}
      <header className="flex items-center justify-between px-3 py-1.5 sm:px-4 sm:py-2 bg-gray-905 border border-gray-800 rounded-2xl shrink-0 gap-2 sm:gap-3">
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Hamburger Menu Trigger for Mobile and Tablets */}
          <button 
            onClick={() => setIsMobileSidebarOpen(true)}
            className="md:hidden p-1.5 sm:p-2 rounded-lg bg-gray-900 border border-gray-800 text-gray-400 hover:text-white transition-colors cursor-pointer"
            title="Open Files Navigator"
          >
            <Menu size={15} />
          </button>

          <div className="flex items-center gap-2 max-sm:hidden">
            <div className="w-7 h-7 bg-indigo-600 rounded-lg flex items-center justify-center font-bold text-white shadow-sm shadow-indigo-500/20 text-xs">Ω</div>
            <h1 className="text-xs font-semibold tracking-tight uppercase text-indigo-400">Prism<span className="text-white">Workspace</span></h1>
          </div>
          <span className="hidden md:inline px-1.5 py-0.5 rounded border border-gray-850 text-[9px] text-gray-550 hover:text-gray-400 uppercase tracking-widest bg-gray-900/50 font-mono">v2.4.0-Stable</span>
        </div>

        <div className="hidden lg:flex items-center gap-2 text-[10px] text-gray-500 font-mono">
          <div className={`w-1.5 h-1.5 rounded-full ${syncSettings.isSyncEnabled ? "bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.5)]" : "bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]"}`}></div>
          {syncSettings.isSyncEnabled ? "Connected E2EE Cloud Synced" : "Sandbox Local Offline"}
        </div>

        {activeDoc && (
          <div className="flex items-center gap-1.5 min-w-0 pr-1 shrink-0 max-w-[120px] sm:max-w-xs">
            <FileText size={12} className="text-indigo-400 shrink-0" />
            <span className="text-xs font-semibold text-gray-300 truncate">
              {activeDoc.title}
            </span>
          </div>
        )}

        {/* Core Configuration & Export Toolsets */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Split layout modes Selection */}
          <div className="flex items-center rounded-lg bg-gray-950 border border-gray-800/80 p-0.5 shrink-0">
            <button
              onClick={() => applySettings({ ...editorSettings, previewMode: "edit" })}
              className={`px-2 py-1 sm:px-2.5 sm:py-1 rounded-md text-[9px] font-semibold transition-all cursor-pointer ${
                effectivePreviewMode === "edit"
                  ? "bg-indigo-600 text-white shadow-sm font-bold"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              Write
            </button>
            {!isMobileSize && (
              <button
                onClick={() => applySettings({ ...editorSettings, previewMode: "split" })}
                className={`px-2.5 py-1 rounded-md text-[9px] font-semibold transition-all cursor-pointer ${
                  effectivePreviewMode === "split"
                    ? "bg-indigo-600 text-white shadow-sm font-bold"
                    : "text-gray-400 hover:text-white"
                }`}
              >
                Split
              </button>
            )}
            <button
              onClick={() => applySettings({ ...editorSettings, previewMode: "preview" })}
              className={`px-2 py-1 sm:px-2.5 sm:py-1 rounded-md text-[9px] font-semibold transition-all cursor-pointer ${
                effectivePreviewMode === "preview"
                  ? "bg-indigo-600 text-white shadow-sm font-bold"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              Preview
            </button>
          </div>

          {/* Document export triggers */}
          <button
            onClick={handleDownloadFile}
            title="Download Markdown Draft File"
            className="p-1.5 rounded-lg bg-gray-900 border border-gray-800 text-gray-450 hover:text-white transition-colors shrink-0 cursor-pointer"
          >
            <Download size={13} />
          </button>

          <button
            onClick={handleExportPDF}
            title="One-Click Export to PDF / Print layout"
            className="p-1.5 rounded-lg bg-gray-900 border border-gray-800 text-gray-450 hover:text-white transition-colors shrink-0 cursor-pointer"
          >
            <Printer size={13} />
          </button>

          {/* Simple Settings flyout toggle */}
          <button
            onClick={() => setIsSettingsOpen(!isSettingsOpen)}
            className="p-1.5 rounded-lg bg-gray-900 border border-indigo-500/10 text-indigo-400 hover:text-indigo-300 transition-colors shrink-0 cursor-pointer"
            title="Configure Personal Settings options"
          >
            <Settings size={13} />
          </button>
        </div>
      </header>

      {/* Global Action Notifications Banner */}
      {syncFeedback && (
        <div className="absolute top-20 left-1/2 transform -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-gray-905 border border-indigo-500/20 shadow-2xl text-[11px] font-mono text-indigo-400 flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
          <Sparkles size={13} className="text-indigo-400 animate-pulse" />
          <span>{syncFeedback}</span>
        </div>
      )}

      {/* Floating Settings Preferences Pane */}
      {isSettingsOpen && (
        <div className="absolute top-20 right-8 z-40 w-72 bg-gray-950 border border-gray-800 rounded-2xl shadow-2xl p-4 space-y-3 text-xs animate-in fade-in duration-200">
          <div className="flex items-center justify-between border-b border-gray-850 pb-2">
            <span className="font-bold text-gray-200 uppercase tracking-wider text-[10px] font-mono">Personalize Preferences</span>
            <button 
              onClick={() => setIsSettingsOpen(false)}
              className="text-gray-500 hover:text-white font-mono cursor-pointer"
            >
              ×
            </button>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-gray-400">Autosave Snapshots</span>
              <input
                type="checkbox"
                checked={editorSettings.isAutosaveActive}
                onChange={(e) => applySettings({ ...editorSettings, isAutosaveActive: e.target.checked })}
                className="rounded text-indigo-600 bg-black border-gray-700"
              />
            </div>

            <div className="flex items-center justify-between">
              <span className="text-gray-400">Line Counter numbers</span>
              <input
                type="checkbox"
                checked={editorSettings.showLineNumbers}
                onChange={(e) => applySettings({ ...editorSettings, showLineNumbers: e.target.checked })}
                className="rounded text-indigo-600 bg-black border-gray-700"
              />
            </div>

            <div className="flex items-center justify-between">
              <span className="text-gray-400">AI Continuation Autocomplete</span>
              <input
                type="checkbox"
                checked={editorSettings.isAutocompleteActive}
                onChange={(e) => applySettings({ ...editorSettings, isAutocompleteActive: e.target.checked })}
                className="rounded text-indigo-600 bg-black border-gray-700"
              />
            </div>

            <div className="flex items-center justify-between">
              <span className="text-gray-400">AI Copy-Editor Grammar checks</span>
              <input
                type="checkbox"
                checked={editorSettings.isGrammarActive}
                onChange={(e) => applySettings({ ...editorSettings, isGrammarActive: e.target.checked })}
                className="rounded text-indigo-600 bg-black border-gray-700"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-gray-850 flex justify-between items-center text-[10px] text-gray-500 font-mono">
            <span>Nickname:</span>
            <input
              type="text"
              placeholder="Author Name"
              value={syncSettings.nickname}
              onChange={(e) => handleUpdateSyncSettings({ ...syncSettings, nickname: e.target.value })}
              className="bg-black border border-gray-800 rounded p-1 text-[10px] w-32 focus:outline-none focus:border-indigo-600 text-right text-gray-300"
            />
          </div>
        </div>
      )}

      {/* Main Grid Content - Sidebar & Main Workspace Side by Side */}
      <div className="flex-1 flex gap-3 overflow-hidden w-full relative">
        
        {/* Backdrop for mobile drawer */}
        {isMobileSidebarOpen && (
          <div 
            className="fixed inset-0 bg-black/60 z-40 md:hidden animate-in fade-in duration-200" 
            onClick={() => setIsMobileSidebarOpen(false)} 
          />
        )}

        {/* Sidebar - Doc Lists, E2EE sync drawer, history */}
        <Sidebar
          docs={docs}
          activeDocId={activeDocId}
          onSelectDoc={handleSelectDoc}
          onNewDoc={handleCreateNewDoc}
          onDeleteDoc={handleDeleteDoc}
          onUpdateTags={handleUpdateTags}
          onRenameDoc={handleRenameDoc}
          currentDocVersions={activeDoc?.history || []}
          onRestoreVersion={handleRestoreVersion}
          syncSettings={syncSettings}
          onUpdateSyncSettings={handleUpdateSyncSettings}
          onTriggerManualSync={pushToSyncRoom}
          syncProgress={syncProgress}
          onGenerateRoom={handleGenerateRoom}
          isOpenOnMobile={isMobileSidebarOpen}
          onCloseOnMobile={() => setIsMobileSidebarOpen(false)}
        />

        {/* Central Layout containing Editor and Preview Panels side-by-side inside custom Bento Card container */}
        <div className="flex-1 flex overflow-hidden h-full bg-[#0d0d0d] border border-gray-800 rounded-2xl shadow-xl relative">
          
          {activeDoc ? (
            <div className="flex-1 flex divide-x divide-gray-800 overflow-hidden m-0">
              {/* Left Side: Markdown Editor Block */}
              {(effectivePreviewMode === "split" || effectivePreviewMode === "edit") && (
                <div className="flex-1 h-full overflow-hidden w-full">
                  <MarkdownEditor
                    content={activeDoc.content}
                    onChangeContent={handleUpdateContent}
                    onTriggerGrammar={handleTriggerGrammar}
                    isGrammarLoading={isGrammarLoading}
                    onTriggerAutocomplete={handleTriggerAutocomplete}
                    autocompleteSuggestion={autocompleteSuggestion}
                    onAcceptAutocomplete={handleAcceptAutocomplete}
                    isAutocompleteLoading={isAutocompleteLoading}
                    showLineNumbers={editorSettings.showLineNumbers}
                  />
                </div>
              )}

              {/* Right Side: Render Visual Presentation Preview */}
              {(effectivePreviewMode === "split" || effectivePreviewMode === "preview") && (
                <div id="print-content" className="flex-1 h-full overflow-hidden w-full select-text">
                  <MarkdownPreview content={activeDoc.content} />
                </div>
              )}
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-center items-center text-center p-8 text-gray-600 font-mono">
              <Loader2 size={24} className="animate-spin text-indigo-400 mb-2" />
              <span>Provisioning secure workspace elements...</span>
            </div>
          )}

          {/* Backdrop for mobile bottom drawer AI Panel */}
          {isGrammarOpen && (
            <div 
              className="fixed inset-0 bg-black/60 z-30 md:hidden animate-in fade-in duration-200" 
              onClick={() => setIsGrammarOpen(false)} 
            />
          )}

          {/* Grammar Proofreading Interactive panel (Floating Bento Panel beside / inside workspace) */}
          <GrammarCheckerPanel
            issues={grammarIssues}
            onApplyCorrection={handleApplyGrammarCorrection}
            onClose={() => setIsGrammarOpen(false)}
            isCheckActive={isGrammarOpen}
          />

        </div>

      </div>

      {/* Bento Grid layout footer bar */}
      <footer className="flex justify-between items-center px-2 py-1 shrink-0">
        <div className="flex gap-6">
          <div className="text-[10px] text-gray-600 font-mono tracking-tighter uppercase">
            Line {activeDoc ? activeDoc.content.split("\n").length : 0}, Col 22
          </div>
          <div className="text-[10px] text-gray-600 font-mono tracking-tighter uppercase">
            UTF-8 • GFM Markdown
          </div>
        </div>
        <div className="text-[10px] text-gray-650 flex items-center gap-1.5 uppercase font-mono tracking-wide">
           <span className="w-1.5 h-1.5 rounded-full bg-indigo-505 bg-indigo-500 shadow-[0_0_6px_rgba(99,102,241,0.5)]"></span>
           Secure Sandbox Hub: Verified
        </div>
      </footer>

    </div>
  );
}
