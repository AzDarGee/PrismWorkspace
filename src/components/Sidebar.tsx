import { useState } from "react";
import { 
  FileText, Plus, Trash2, Tag, Key, RefreshCw, Folder, 
  History, Clock, Check, X, ArrowUpRight, Copy, Share2, HelpCircle 
} from "lucide-react";
import { MarkdownDoc, SyncSettings, DocVersion } from "../types";

interface SidebarProps {
  docs: MarkdownDoc[];
  activeDocId: string;
  onSelectDoc: (id: string) => void;
  onNewDoc: () => void;
  onDeleteDoc: (id: string) => void;
  onUpdateTags: (id: string, tags: string[]) => void;
  onRenameDoc: (id: string, title: string) => void;
  
  // Versions
  currentDocVersions: DocVersion[];
  onRestoreVersion: (version: DocVersion) => void;
  
  // Syncing
  syncSettings: SyncSettings;
  onUpdateSyncSettings: (settings: SyncSettings) => void;
  onTriggerManualSync: () => Promise<void>;
  syncProgress: "idle" | "syncing" | "success" | "error";
  onGenerateRoom: () => Promise<void>;

  // Mobile support active properties
  isOpenOnMobile?: boolean;
  onCloseOnMobile?: () => void;
}

export function Sidebar({
  docs,
  activeDocId,
  onSelectDoc,
  onNewDoc,
  onDeleteDoc,
  onUpdateTags,
  onRenameDoc,
  currentDocVersions,
  onRestoreVersion,
  syncSettings,
  onUpdateSyncSettings,
  onTriggerManualSync,
  syncProgress,
  onGenerateRoom,
  isOpenOnMobile = false,
  onCloseOnMobile
}: SidebarProps) {
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [newTagInput, setNewTagInput] = useState("");
  const [editingTitleId, setEditingTitleId] = useState<string | null>(null);
  const [renameInput, setRenameInput] = useState("");
  const [isSyncExpanded, setIsSyncExpanded] = useState(false);
  const [isHistoryExpanded, setIsHistoryExpanded] = useState(false);
  const [roomInput, setRoomInput] = useState("");
  const [copiedCode, setCopiedCode] = useState(false);

  // Active Doc reference
  const activeDoc = docs.find(d => d.id === activeDocId) || null;

  // Compile all distinct tags
  const distinctTags = Array.from(new Set(docs.flatMap(d => d.tags || [])));

  // Filter docs based on tag
  const filteredDocs = tagFilter 
    ? docs.filter(d => d.tags && d.tags.includes(tagFilter))
    : docs;

  // Start doc renames
  function startRename(doc: MarkdownDoc) {
    setEditingTitleId(doc.id);
    setRenameInput(doc.title);
  }

  function saveRename() {
    if (editingTitleId && renameInput.trim()) {
      onRenameDoc(editingTitleId, renameInput.trim());
    }
    setEditingTitleId(null);
  }

  // Manage Tags for current Active Doc
  function appendTag() {
    if (!activeDoc || !newTagInput.trim()) return;
    const sanitized = newTagInput.trim().toLowerCase();
    if (!activeDoc.tags.includes(sanitized)) {
      onUpdateTags(activeDoc.id, [...activeDoc.tags, sanitized]);
    }
    setNewTagInput("");
  }

  function removeTag(tagToRemove: string) {
    if (!activeDoc) return;
    onUpdateTags(activeDoc.id, activeDoc.tags.filter(t => t !== tagToRemove));
  }

  // Clipboard copy
  function copyRoomCode() {
    if (!syncSettings.roomId) return;
    navigator.clipboard.writeText(syncSettings.roomId);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  }

  return (
    <aside className={`w-80 min-w-[20rem] h-full bg-gray-950 border border-gray-800 text-gray-300 flex flex-col overflow-hidden select-none p-4 shadow-2xl transition-all duration-300 max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:z-50 max-md:max-w-[85vw] md:bg-gray-900/40 md:rounded-2xl md:border-gray-805 md:shadow-xl ${
      isOpenOnMobile ? "max-md:translate-x-0" : "max-md:-translate-x-full md:translate-x-0"
    }`}>
      
      {/* Workspace App Brand Header */}
      <div className="pb-4 border-b border-gray-800 flex items-center justify-between shrink-0 gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-black text-sm shadow-md shadow-indigo-500/30 shrink-0">
            Ω
          </div>
          <div className="truncate">
            <h1 className="text-xs font-bold tracking-tight text-white leading-tight">Workspace Hub</h1>
            <span className="text-[9px] font-mono text-gray-550 tracking-wider uppercase">Local Crypt</span>
          </div>
        </div>
        
        <div className="flex items-center gap-1 shrink-0">
          <button 
            onClick={() => {
              onNewDoc();
              if (onCloseOnMobile) onCloseOnMobile();
            }}
            title="Create New Document"
            className="p-1.5 rounded-lg bg-indigo-600/10 hover:bg-indigo-600/20 text-indigo-400 transition-colors border border-indigo-500/20 shadow-sm flex items-center gap-1 text-xs px-2.5 cursor-pointer font-medium"
          >
            <Plus size={13} />
            <span>New</span>
          </button>

          {onCloseOnMobile && (
            <button
              onClick={onCloseOnMobile}
              className="md:hidden p-1.5 rounded-lg bg-gray-900 border border-gray-800 text-gray-400 hover:text-white transition-colors cursor-pointer"
              title="Close Panel"
            >
              <X size={13} />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto overflow-x-hidden py-3 space-y-4 pr-0.5">
        
        {/* Document Explorer List */}
        <div>
          <div className="flex items-center justify-between px-1.5 mb-2">
            <span className="text-[10px] font-mono font-bold text-gray-500 uppercase tracking-widest flex items-center gap-1.5 animate-pulse">
              <Folder size={11} /> Files
            </span>
            {tagFilter && (
              <button 
                onClick={() => setTagFilter(null)}
                className="text-[10px] text-indigo-400 hover:text-indigo-300 transition-colors flex items-center gap-0.5 cursor-pointer font-semibold animate-in fade-in"
              >
                Clear <X size={9} />
              </button>
            )}
          </div>
          
          <div className="space-y-1 max-h-52 overflow-y-auto pr-1">
            {filteredDocs.length === 0 ? (
              <div className="p-3 text-center text-xs text-gray-600 italic bg-gray-950/40 border border-gray-800/85 rounded-xl">
                No documents found
              </div>
            ) : (
              filteredDocs.map(doc => {
                const isActive = doc.id === activeDocId;
                const isEditing = doc.id === editingTitleId;

                return (
                  <div 
                    key={doc.id}
                    onClick={() => {
                      if (!isEditing) {
                        onSelectDoc(doc.id);
                        if (onCloseOnMobile) onCloseOnMobile();
                      }
                    }}
                    className={`group w-full p-2.5 rounded-xl flex items-center justify-between transition-all cursor-pointer border ${
                      isActive 
                        ? "bg-indigo-950/15 border-indigo-500/20 text-indigo-400" 
                        : "hover:bg-gray-800/30 border-transparent text-gray-450 hover:text-gray-200"
                    }`}
                  >
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <FileText size={14} className={isActive ? "text-indigo-400" : "text-gray-500"} />
                      
                      {isEditing ? (
                        <input
                          type="text"
                          value={renameInput}
                          onChange={(e) => setRenameInput(e.target.value)}
                          onBlur={saveRename}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") saveRename();
                            if (e.key === "Escape") setEditingTitleId(null);
                          }}
                          autoFocus
                          className="w-full bg-[#161622] text-xs text-white rounded border border-indigo-500 px-1 py-0.5 focus:outline-none"
                          onClick={(e) => e.stopPropagation()}
                        />
                      ) : (
                        <span 
                          className="text-xs font-medium truncate"
                          onDoubleClick={() => startRename(doc)}
                        >
                          {doc.title}
                        </span>
                      )}
                    </div>

                    {!isEditing && (
                      <div className="md:opacity-0 md:group-hover:opacity-100 flex items-center gap-1.5 transition-opacity shrink-0">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            startRename(doc);
                          }}
                          className="p-1.5 rounded hover:bg-gray-800 text-gray-450 hover:text-white transition-colors cursor-pointer"
                          title="Rename Document"
                        >
                          <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                        </button>
                        {docs.length > 1 && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteDoc(doc.id);
                            }}
                            className="p-1.5 rounded hover:bg-red-950/40 text-gray-450 hover:text-red-400 transition-colors cursor-pointer"
                            title="Delete Document"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Dynamic Tag Management */}
        <div>
          <span className="text-[10px] font-mono font-bold text-gray-500 uppercase tracking-widest mb-2 flex items-center gap-1.5 px-1">
            <Tag size={11} /> Tags
          </span>
          
          {/* Active document tags */}
          {activeDoc && (
            <div className="p-3 rounded-xl bg-gray-900/30 border border-gray-800 space-y-2 mb-2">
              <div className="flex flex-wrap gap-1.5">
                {activeDoc.tags.length === 0 ? (
                  <span className="text-[10px] text-gray-600 italic">No tags associated</span>
                ) : (
                  activeDoc.tags.map(t => (
                    <span 
                      key={t}
                      className="px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-400 text-[10px] border border-indigo-500/20 flex items-center gap-1"
                    >
                      <span>{t}</span>
                      <button 
                        onClick={() => removeTag(t)}
                        className="text-indigo-400 hover:text-red-400 font-bold transition-colors ml-0.5"
                      >
                        ×
                      </button>
                    </span>
                  ))
                )}
              </div>
              
              <div className="flex items-center gap-1 mt-1">
                <input
                  type="text"
                  placeholder="new tag..."
                  value={newTagInput}
                  onChange={(e) => setNewTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") appendTag();
                  }}
                  className="flex-1 bg-gray-950 rounded-lg border border-gray-800 text-[10px] p-1.5 text-gray-300 focus:outline-none focus:border-indigo-600"
                />
                <button 
                  onClick={appendTag}
                  className="p-1.5 rounded-lg bg-indigo-600/10 border border-indigo-500/20 text-[10px] text-indigo-400 flex items-center justify-center cursor-pointer font-medium hover:bg-indigo-600/25 px-2.5 transition-all"
                >
                  Add
                </button>
              </div>
            </div>
          )}

          {/* Global Tag Filters */}
          {distinctTags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 px-0.5 mt-2">
              {distinctTags.map(tag => (
                <button
                  key={tag}
                  onClick={() => setTagFilter(tag === tagFilter ? null : tag)}
                  className={`text-[10px] px-2 py-1 rounded-md cursor-pointer transition-all border ${
                    tag === tagFilter 
                      ? "bg-indigo-600 text-white font-semibold border-indigo-500" 
                      : "bg-indigo-500/5 text-indigo-400 border-indigo-500/10 hover:border-indigo-500/20"
                  }`}
                >
                  #{tag}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* E2EE Cloud Sync Module Drawer */}
        <div className="border border-gray-800 rounded-xl overflow-hidden bg-gray-900/20">
          <button 
            onClick={() => setIsSyncExpanded(!isSyncExpanded)}
            className="w-full p-3 bg-gray-900/30 flex items-center justify-between text-xs font-semibold text-white focus:outline-none cursor-pointer"
          >
            <span className="flex items-center gap-1.5 text-[11px] font-medium">
              <Key size={12} className="text-emerald-400" /> End-to-End Cryptography
            </span>
            <span className="text-[9px] uppercase font-mono tracking-wider text-emerald-400/85">
              {syncSettings.isSyncEnabled ? "Connected" : "Offline Only"}
            </span>
          </button>

          {isSyncExpanded && (
            <div className="p-3 space-y-3 border-t border-[#181824] bg-black/40">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-mono text-gray-400 uppercase tracking-wider">Passphrase (E2EE Key)</label>
                <span className="text-[8px] font-mono text-emerald-500 uppercase tracking-wider bg-emerald-500/10 px-1 rounded border border-emerald-500/20">AES-GCM-256</span>
              </div>
              <input
                type="password"
                placeholder="Required for cloud sync security"
                value={syncSettings.encryptionKey}
                onChange={(e) => onUpdateSyncSettings({
                  ...syncSettings,
                  encryptionKey: e.target.value
                })}
                className="w-full bg-black rounded border border-gray-800 text-xs p-1.5 focus:outline-none focus:border-emerald-600 text-white font-mono"
              />

              <div className="space-y-1">
                <label className="text-[10px] font-mono text-gray-400 uppercase tracking-wider">Sync Room Code</label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    placeholder="Enter Code or Generate"
                    value={roomInput || syncSettings.roomId}
                    onChange={(e) => {
                      setRoomInput(e.target.value.toUpperCase());
                      onUpdateSyncSettings({
                        ...syncSettings,
                        roomId: e.target.value.toUpperCase()
                      });
                    }}
                    className="flex-1 bg-black rounded border border-gray-800 text-xs p-1.5 focus:outline-none focus:border-indigo-600 text-white font-mono uppercase"
                  />
                  {syncSettings.isSyncEnabled ? (
                    <button
                      onClick={copyRoomCode}
                      className="p-2 rounded bg-gray-900 border border-gray-800 text-gray-400 hover:text-white"
                      title="Copy Room Code"
                    >
                      {copiedCode ? <Check size={13} className="text-green-400" /> : <Copy size={13} />}
                    </button>
                  ) : (
                    <button
                      onClick={onGenerateRoom}
                      className="px-2.5 rounded bg-indigo-600 hover:bg-indigo-500 text-[10px] text-white font-medium cursor-pointer"
                      title="Create Sync Room"
                    >
                      Generate
                    </button>
                  )}
                </div>
              </div>

              <div className="pt-1 flex items-center justify-between">
                <div className="flex items-center gap-1">
                  <input
                    type="checkbox"
                    id="sync-active"
                    checked={syncSettings.isSyncEnabled}
                    disabled={!syncSettings.encryptionKey.trim() || !syncSettings.roomId.trim()}
                    onChange={(e) => onUpdateSyncSettings({
                      ...syncSettings,
                      isSyncEnabled: e.target.checked
                    })}
                    className="rounded text-indigo-600 bg-black border-gray-800 focus:ring-opacity-0 focus:ring-offset-0"
                  />
                  <label htmlFor="sync-active" className="text-[10px] font-mono text-gray-300 select-none">
                    Enable Real-time Sync
                  </label>
                </div>

                {syncSettings.isSyncEnabled && (
                  <button
                    onClick={onTriggerManualSync}
                    disabled={syncProgress === "syncing"}
                    className="p-1 rounded bg-gray-900 border border-gray-800 text-gray-400 hover:text-white flex items-center gap-1 text-[10px]"
                    title="Manual Cloud Sync Force Update"
                  >
                    <RefreshCw size={10} className={syncProgress === "syncing" ? "animate-spin text-emerald-400" : ""} />
                    <span>Sync Now</span>
                  </button>
                )}
              </div>

              {syncSettings.isSyncEnabled && (
                <div className="text-[9px] font-mono text-gray-500 space-y-0.5 border-t border-gray-900 pt-2">
                  <div className="flex justify-between">
                    <span>Status:</span>
                    <span className="text-emerald-400 font-semibold flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_5px_rgba(34,197,94,0.3)]"></span>
                      Secure Linked
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Last Synced:</span>
                    <span className="truncate">{syncSettings.lastSyncedAt ? new Date(syncSettings.lastSyncedAt).toLocaleTimeString() : "Never"}</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Version Control History Panel */}
        <div className="border border-gray-800 rounded-xl overflow-hidden bg-gray-900/20">
          <button 
            onClick={() => setIsHistoryExpanded(!isHistoryExpanded)}
            className="w-full p-3 bg-gray-900/30 flex items-center justify-between text-xs font-semibold text-white focus:outline-none cursor-pointer"
          >
            <span className="flex items-center gap-1.5 text-[11px] font-medium">
              <History size={12} className="text-indigo-400" /> Save History
            </span>
            <span className="text-[10px] font-mono text-gray-500">
              {currentDocVersions.length} {currentDocVersions.length === 1 ? "save" : "saves"}
            </span>
          </button>

          {isHistoryExpanded && (
            <div className="p-3 bg-black/40 border-t border-[#181824] space-y-2 max-h-48 overflow-y-auto">
              <span className="block text-[10px] font-mono text-gray-500 uppercase tracking-wider mb-1">Select previous document version to restore</span>
              {currentDocVersions.length === 0 ? (
                <div className="text-center italic text-[10px] text-gray-600 p-2">
                  No save checkpoints recorded
                </div>
              ) : (
                currentDocVersions.map((version, index) => {
                  const savedDate = new Date(version.updatedAt);
                  return (
                    <div 
                      key={version.id}
                      className="p-2 rounded bg-gray-950 hover:bg-[#12121a]/80 border border-gray-800/60 flex items-center justify-between text-xs group"
                    >
                      <div className="min-w-0 pr-2">
                        <div className="flex items-center gap-1 text-[11px] font-medium text-white">
                          <Clock size={10} className="text-gray-500" />
                          <span>{savedDate.toLocaleTimeString()}</span>
                          <span className="text-[9px] font-mono text-gray-500">({savedDate.toLocaleDateString()})</span>
                        </div>
                        <p className="text-[9px] text-gray-400 tracking-tight leading-normal truncate mt-0.5">
                          {version.label || "Auto Backup"}
                        </p>
                      </div>

                      <button
                        onClick={() => onRestoreVersion(version)}
                        className="opacity-0 group-hover:opacity-100 px-1.5 py-0.5 rounded bg-indigo-600/20 text-indigo-400 hover:bg-indigo-600 border border-indigo-500/20 hover:text-white text-[9px] font-mono transition-all uppercase cursor-pointer"
                        title="Rollback documentation content to this timestamp"
                      >
                        Rollback
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

      </div>

      {/* Footer Branding Panel */}
      <div className="pt-3 border-t border-[#1a1a24] bg-transparent flex items-center justify-between text-[11px] text-gray-505 font-mono">
        <span>UTC: 2026-05-25</span>
        <span className="flex items-center gap-0.5"><Folder size={10} /> LocalStorage Encrypted</span>
      </div>

    </aside>
  );
}
