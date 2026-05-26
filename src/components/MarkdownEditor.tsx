import { useRef, useState, DragEvent, ChangeEvent } from "react";
import { 
  Bold, Italic, Heading, Code, List, CheckSquare, 
  Image, Sparkles, HelpCircle, Loader2, ArrowRightLeft, Maximize2 
} from "lucide-react";

interface MarkdownEditorProps {
  content: string;
  onChangeContent: (text: string) => void;
  onTriggerGrammar: () => void;
  isGrammarLoading: boolean;
  onTriggerAutocomplete: (textBeforeCursor: string, selectionStart: number) => Promise<void>;
  autocompleteSuggestion: string | null;
  onAcceptAutocomplete: () => void;
  isAutocompleteLoading: boolean;
  showLineNumbers: boolean;
}

export function MarkdownEditor({
  content,
  onChangeContent,
  onTriggerGrammar,
  isGrammarLoading,
  onTriggerAutocomplete,
  autocompleteSuggestion,
  onAcceptAutocomplete,
  isAutocompleteLoading,
  showLineNumbers
}: MarkdownEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);

  // Line count array helper
  const lineCount = content.split("\n").length;
  const lineNumbers = Array.from({ length: Math.max(lineCount, 1) }, (_, i) => i + 1);

  // Helper to insert markdown tags at cursor selection
  function insertFormat(before: string, after: string = "") {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = textarea.value;

    const selectedText = text.substring(start, end);
    const replacement = before + selectedText + after;

    const newContent = text.substring(0, start) + replacement + text.substring(end);
    onChangeContent(newContent);

    // Reposition cursor
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(
        start + before.length,
        start + before.length + selectedText.length
      );
    }, 10);
  }

  // Handle standard toolbar operations
  const formats = [
    { label: "Bold", icon: <Bold size={14} />, action: () => insertFormat("**", "**") },
    { label: "Italic", icon: <Italic size={14} />, action: () => insertFormat("*", "*") },
    { label: "Header", icon: <Heading size={14} />, action: () => insertFormat("### ", "") },
    { label: "Code", icon: <Code size={14} />, action: () => insertFormat("\n```js\n", "\n```\n") },
    { label: "List", icon: <List size={14} />, action: () => insertFormat("\n- ", "") },
    { label: "Task List", icon: <CheckSquare size={14} />, action: () => insertFormat("\n- [ ] ", "") },
  ];

  // Helper to perform Image upload on backend
  async function performImageUpload(file: File) {
    if (!file.type.startsWith("image/")) {
      setUploadProgress("Error: File must be an image");
      setTimeout(() => setUploadProgress(null), 3000);
      return;
    }

    setUploadProgress("Uploading Image...");
    try {
      // Convert to Base64
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = async () => {
        const result = reader.result as string;
        const base64Data = result.split(",")[1];
        const mimeType = file.type;

        const response = await fetch("/api/upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            base64Data,
            mimeType,
            filename: file.name
          })
        });

        if (!response.ok) {
          throw new Error("Backend upload failed");
        }

        const data = await response.json();
        // Insert markdown image code
        const imageMarkdown = `\n![${file.name}](${data.url})\n`;
        insertFormat(imageMarkdown);
        setUploadProgress(null);
      };
    } catch (error) {
      console.error("Image upload failed", error);
      setUploadProgress("Scan failed: File upload error");
      setTimeout(() => setUploadProgress(null), 3000);
    }
  }

  // Drag and Drop files
  function handleDragOver(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(true);
  }

  function handleDragLeave() {
    setIsDragging(false);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      performImageUpload(e.dataTransfer.files[0]);
    }
  }

  // Handle click file selects
  function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    if (e.target.files && e.target.files[0]) {
      performImageUpload(e.target.files[0]);
    }
  }

  // Trigger Gemini smart autocomplete based on current cursor surroundings
  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    const textarea = textareaRef.current;
    if (!textarea) return;

    // 1. Tab to accept Autocomplete Suggestions
    if (e.key === "Tab") {
      if (autocompleteSuggestion) {
        e.preventDefault();
        onAcceptAutocomplete();
        return;
      }

      // If no suggestion, allow user to trigger smart completion using Tab!
      const cursorOffset = textarea.selectionStart;
      const textBeforeCursor = textarea.value.substring(0, cursorOffset);
      if (textBeforeCursor.trim()) {
        e.preventDefault();
        onTriggerAutocomplete(textBeforeCursor, cursorOffset);
      }
    }
    
    // 2. Ctrl + Space to trigger grammar audits
    if (e.ctrlKey && e.key === " ") {
      e.preventDefault();
      onTriggerGrammar();
    }

    // 3. Ctrl + B for Bold shortcut
    if (e.ctrlKey && e.key === "b") {
      e.preventDefault();
      insertFormat("**", "**");
    }
  }

  return (
    <div 
      className={`h-full flex flex-col bg-[#0c0d12] relative select-text ${
        isDragging ? "border-2 border-dashed border-indigo-500 rounded" : ""
      }`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      
      {/* Editor top toolbar */}
      <div className="flex items-center justify-between p-2 bg-[#090a0d] border-b border-[#13141b] overflow-x-auto gap-3">
        <div className="flex items-center gap-1.5 shrink-0">
          {formats.map((fmt, idx) => (
            <button
              key={idx}
              onClick={fmt.action}
              className="p-1.5 rounded hover:bg-[#1a1c26] text-gray-400 hover:text-white transition-colors cursor-pointer"
              title={fmt.label}
            >
              {fmt.icon}
            </button>
          ))}
          
          <div className="h-4 w-px bg-gray-800 mx-1 shrink-0" />
          
          {/* Integrated Image Upload Click Button */}
          <label 
            title="Upload/Insert Image (Drag & Drop or Click)"
            className="p-1.5 rounded hover:bg-[#1a1c26] text-indigo-400 hover:text-indigo-300 transition-colors cursor-pointer flex items-center justify-center shrink-0"
          >
            <input 
              type="file" 
              accept="image/*" 
              className="hidden" 
              onChange={handleFileSelect} 
            />
            <Image size={14} />
          </label>
        </div>

        {/* AI Action Tooltips */}
        <div className="flex items-center gap-2 shrink-0 pr-1">
          {uploadProgress && (
            <span className="text-[10px] font-mono text-indigo-400 animate-pulse bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20">
              {uploadProgress}
            </span>
          )}

          <button
            onClick={onTriggerGrammar}
            disabled={isGrammarLoading || !content.trim()}
            className="px-2.5 py-1 rounded bg-[#131524] hover:bg-indigo-600/20 text-indigo-400 hover:text-indigo-300 text-[10px] font-mono font-medium flex items-center gap-1.5 transition-all border border-indigo-500/20 cursor-pointer disabled:opacity-50 disabled:pointer-events-none"
            title="Inspect grammar using Gemini Flash Artificial Intelligence (Ctrl + Space)"
          >
            {isGrammarLoading ? (
              <Loader2 size={11} className="animate-spin text-indigo-400" />
            ) : (
              <Sparkles size={11} className="text-indigo-400" />
            )}
            <span>AI Copy-Editor</span>
          </button>
        </div>
      </div>

      {/* Editor workspace */}
      <div className="flex-1 flex overflow-hidden w-full relative">
        
        {/* Line Numbers channel */}
        {showLineNumbers && (
          <div className="w-10 min-w-[2.5rem] bg-[#07080a] py-4 select-none pr-2.5 text-right font-mono text-[10px] text-gray-600 border-r border-[#101117] leading-6 h-full overflow-hidden shrink-0">
            {lineNumbers.map((num) => (
              <div key={num}>{num}</div>
            ))}
          </div>
        )}

        {/* Text Area node */}
        <div className="flex-1 h-full relative">
          <textarea
            ref={textareaRef}
            value={content}
            onChange={(e) => onChangeContent(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Write elegant markdown here... (Press Tab at word end for smart AI additions, drop image file to import)"
            className="w-full h-full bg-transparent text-gray-200 p-4 font-mono text-[12px] focus:outline-none resize-none leading-6 placeholder:text-gray-600 text-left overflow-y-auto"
            style={{ tabSize: 4 }}
          />

          {/* Floating AI Autocomplete overlay */}
          {autocompleteSuggestion && (
            <div className="absolute bottom-4 left-4 right-4 p-3 bg-indigo-950 border border-indigo-500/30 rounded-lg shadow-xl flex items-center justify-between text-xs animate-in slide-in-from-bottom border-l-4 border-l-indigo-400">
              <div className="flex items-center gap-2 min-w-0 pr-3">
                <Sparkles size={14} className="text-indigo-400 shrink-0" />
                <p className="text-gray-300 truncate font-mono">
                  Smart completions: <span className="text-indigo-200 italic font-semibold">{autocompleteSuggestion}</span>
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button 
                  onClick={onAcceptAutocomplete}
                  className="px-2 py-0.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-[10px]"
                >
                  Press TAB to Accept
                </button>
              </div>
            </div>
          )}

          {isAutocompleteLoading && (
            <div className="absolute bottom-4 right-4 p-2 bg-[#0d0e14] border border-gray-800 rounded flex items-center gap-1.5 text-[10px] font-mono text-gray-400">
              <Loader2 size={12} className="animate-spin text-indigo-400" />
              <span>Fetching AI autocompletion suggestion...</span>
            </div>
          )}
        </div>
      </div>

      {/* Editor Status bar details */}
      <div className="px-3.5 py-1.5 bg-[#090a0d] border-t border-[#13141b] flex items-center justify-between text-[10px] font-mono text-gray-500">
        <div className="flex items-center gap-3">
          <span>Words: {content.trim().split(/\s+/).filter(Boolean).length}</span>
          <span>Chars: {content.length}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          <span>Editor Live</span>
        </div>
      </div>

    </div>
  );
}
