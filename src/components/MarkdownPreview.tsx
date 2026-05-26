import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { MermaidRenderer } from "./MermaidRenderer";
import { Maximize2, FileText, Check } from "lucide-react";

interface MarkdownPreviewProps {
  content: string;
}

export function MarkdownPreview({ content }: MarkdownPreviewProps) {
  // Custom markdown component overrides
  const customComponents = {
    // Intercept code blocks for Mermaid rendering
    code({ node, inline, className, children, ...props }: any) {
      const match = /language-(\w+)/.exec(className || "");
      const isMermaid = match && match[1] === "mermaid";
      const codeString = String(children).replace(/\n$/, "");

      if (isMermaid) {
        return <MermaidRenderer chart={codeString} />;
      }

      // Render standard code block
      return (
        <code 
          className={`${className} px-1.5 py-0.5 rounded bg-[#161722] text-[#93c5fd] font-mono text-[12px] border border-gray-800/80`} 
          {...props}
        >
          {children}
        </code>
      );
    },
    
    // Style preformatted sections
    pre({ children, ...props }: any) {
      return (
        <pre 
          className="p-4 rounded-lg bg-[#07080d] border border-gray-800/80 overflow-x-auto my-4 font-mono text-[12px] text-gray-300 leading-relaxed shadow-inner"
          {...props}
        >
          {children}
        </pre>
      );
    },

    // Style standard links to open securely
    a({ href, children, ...props }: any) {
      return (
        <a 
          href={href} 
          target="_blank" 
          rel="noopener noreferrer" 
          className="text-indigo-400 hover:text-indigo-300 underline font-medium transition-colors"
          {...props}
        >
          {children}
        </a>
      );
    },

    // Style GFM tables impeccably
    table({ children, ...props }: any) {
      return (
        <div className="overflow-x-auto my-6 border border-gray-800/60 rounded-lg">
          <table className="min-w-full divide-y divide-gray-800" {...props}>
            {children}
          </table>
        </div>
      );
    },

    thead({ children, ...props }: any) {
      return <thead className="bg-[#0b0c11]" {...props}>{children}</thead>;
    },

    tbody({ children, ...props }: any) {
      return <tbody className="divide-y divide-gray-800 bg-transparent" {...props}>{children}</tbody>;
    },

    tr({ children, ...props }: any) {
      return <tr className="hover:bg-[#08090d]/50 transition-colors" {...props}>{children}</tr>;
    },

    th({ children, ...props }: any) {
      return (
        <th 
          className="px-4 py-2.5 text-left text-xs font-semibold text-gray-300 tracking-wider uppercase border-b border-gray-800" 
          {...props}
        >
          {children}
        </th>
      );
    },

    td({ children, ...props }: any) {
      return (
        <td className="px-4 py-2 text-sm text-gray-400 leading-normal" {...props}>
          {children}
        </td>
      );
    },

    // Style headers cleanly
    h1({ children, ...props }: any) {
      return <h1 className="text-xl font-bold text-white mt-7 mb-4 tracking-tight border-b border-gray-800 pb-2 leading-snug" {...props}>{children}</h1>;
    },

    h2({ children, ...props }: any) {
      return <h2 className="text-lg font-bold text-white mt-6 mb-3 tracking-tight border-b border-[#141520] pb-1.5 leading-snug" {...props}>{children}</h2>;
    },

    h3({ children, ...props }: any) {
      return <h3 className="text-md font-semibold text-gray-200 mt-5 mb-2 leading-snug" {...props}>{children}</h3>;
    },

    p({ children, ...props }: any) {
      return <p className="text-sm text-gray-300 leading-7 my-3 select-text" {...props}>{children}</p>;
    },

    blockquote({ children, ...props }: any) {
      return (
        <blockquote 
          className="pl-4 border-l-4 border-indigo-500/85 my-4 italic text-gray-400 font-serif" 
          {...props}
        >
          {children}
        </blockquote>
      );
    },

    // Style inputs to look pristine in checklist form
    input({ type, checked, ...props }: any) {
      if (type === "checkbox") {
        return (
          <input
            type="checkbox"
            checked={checked}
            readOnly
            className="rounded text-indigo-600 bg-black border-gray-800 focus:ring-0 w-3.5 h-3.5 mr-2 accent-indigo-600 align-middle select-none pointer-events-none"
            {...props}
          />
        );
      }
      return <input type={type} checked={checked} {...props} />;
    },

    // Style standard lists
    ul({ children, ...props }: any) {
      return <ul className="list-disc pl-5 my-3 text-sm text-gray-300 space-y-1.5" {...props}>{children}</ul>;
    },

    ol({ children, ...props }: any) {
      return <ol className="list-decimal pl-5 my-3 text-sm text-gray-300 space-y-1.5" {...props}>{children}</ol>;
    },

    li({ children, ...props }: any) {
      return <li className="leading-snug text-gray-300" {...props}>{children}</li>;
    }
  };

  return (
    <div className="h-full flex flex-col bg-[#050608] text-gray-300 select-text overflow-hidden">
      
      {/* Mini Preview Header tabs */}
      <div className="flex items-center justify-between p-2.5 bg-[#090a0d] border-b border-[#13141b] shrink-0">
        <span className="text-xs font-mono text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
          <FileText size={12} className="text-indigo-400" /> Dynamic Document Preview
        </span>
        <div className="flex items-center gap-1.5">
          <span className="text-[9px] font-mono text-gray-500 uppercase tracking-widest bg-[#121319] border border-gray-800 px-1.5 py-0.5 rounded">GFM Compliant</span>
        </div>
      </div>

      {/* Render Box wrapper */}
      <div className="flex-1 overflow-y-auto p-6 md:p-8 select-text text-left max-w-4xl mx-auto w-full">
        {content.trim() === "" ? (
          <div className="h-full flex flex-col justify-center items-center text-center text-gray-600 py-12">
            <p className="text-xs font-semibold uppercase tracking-wider mb-1">Editor Empty</p>
            <p className="text-[11.5px]">Configure outline text to view structural dynamic layouts</p>
          </div>
        ) : (
          <div className="prose prose-invert max-w-none text-left select-text">
            <Markdown remarkPlugins={[remarkGfm]} components={customComponents}>
              {content}
            </Markdown>
          </div>
        )}
      </div>

    </div>
  );
}
