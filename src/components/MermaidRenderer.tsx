import { useEffect, useRef, useState } from "react";
import mermaid from "mermaid";

// Initialize mermaid configurations for clean, elegant dark-matched diagramming
try {
  mermaid.initialize({
    startOnLoad: false,
    theme: "dark",
    securityLevel: "loose",
    themeVariables: {
      background: "#12131a",
      primaryColor: "#2a2d3d",
      primaryTextColor: "#f1f5f9",
      lineColor: "#64748b",
      secondaryColor: "#1e1b4b",
      tertiaryColor: "#1a1c23"
    }
  });
} catch (err) {
  console.error("Failed to initialize Mermaid:", err);
}

interface MermaidRendererProps {
  chart: string;
}

export function MermaidRenderer({ chart }: MermaidRendererProps) {
  const containerId = useRef(`mermaid-${Math.random().toString(36).substring(2, 9)}`);
  const elementRef = useRef<HTMLDivElement>(null);
  const [svg, setSvg] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function renderChart() {
      if (!elementRef.current) return;
      setError(null);

      try {
        // Clean and prepare chart syntax
        const rawText = chart.trim();
        if (!rawText) return;

        // Perform standard syntax check using mermaid's internal parser
        const element = document.createElement("div");
        element.id = "tmp-mermaid-parse";
        
        // Wait for render process
        const renderResult = await mermaid.render(containerId.current, rawText);
        if (active) {
          setSvg(renderResult.svg);
        }
      } catch (err: any) {
        console.warn("Mermaid Parse/Render Issue:", err);
        if (active) {
          setError(err?.message || "Syntax error in diagram configuration");
        }
        // Force reset the bad mermaid state
        try {
          const badRenderElement = document.getElementById(containerId.current);
          if (badRenderElement) {
            badRenderElement.remove();
          }
        } catch {}
      }
    }

    // Debounce mermaid renderings to prevent CPU stutter during heavy content typing
    const timer = setTimeout(() => {
      renderChart();
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [chart]);

  if (error) {
    return (
      <div className="my-4 p-4 rounded-lg bg-red-950/20 border border-red-900/40 text-red-400 font-mono text-xs overflow-x-auto">
        <div className="font-semibold mb-1 flex items-center gap-1">
          <span>⚠️ Flowchart Parser Exception</span>
        </div>
        <pre className="whitespace-pre-wrap">{error}</pre>
      </div>
    );
  }

  if (!svg) {
    return (
      <div className="my-4 p-6 rounded-lg bg-gray-900/40 border border-gray-800 animate-pulse text-center text-xs text-gray-500 font-mono">
        Configuring flow structural graph elements...
      </div>
    );
  }

  return (
    <div 
      ref={elementRef}
      className="my-5 p-5 rounded-lg bg-[#0c0d12] border border-gray-800/80 overflow-x-auto flex justify-center items-center shadow-inner"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
