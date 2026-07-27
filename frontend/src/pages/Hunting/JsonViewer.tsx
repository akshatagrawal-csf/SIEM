import { useState } from "react";
import { ChevronRight, ChevronDown } from "lucide-react";

interface JsonViewerProps {
  data: unknown;
  level?: number;
}

export function JsonViewer({ data, level = 0 }: JsonViewerProps) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const toggleExpand = (key: string) => {
    setExpanded((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const renderValue = (val: unknown) => {
    if (val === null) return <span className="text-gray-500">null</span>;
    if (typeof val === "boolean") return <span className="text-blue-400">{val ? "true" : "false"}</span>;
    if (typeof val === "number") return <span className="text-orange-400">{val}</span>;
    if (typeof val === "string") return <span className="text-green-400">"{val}"</span>;
    return null; // For object/array, handled separately
  };

  if (typeof data !== "object" || data === null) {
    return renderValue(data);
  }

  const isArray = Array.isArray(data);
  const keys = Object.keys(data);

  if (keys.length === 0) {
    return <span className="text-gray-400">{isArray ? "[]" : "{}"}</span>;
  }

  return (
    <div className="font-mono text-xs leading-5">
      <span className="text-gray-400">{isArray ? "[" : "{"}</span>
      <div className="pl-4 border-l border-border/30 ml-2 py-1">
        {keys.map((key, index) => {
          const objData = data as Record<string, unknown>;
          const value = objData[key];
          const isComplex = typeof value === "object" && value !== null;
          const isExpanded = expanded[key];

          return (
            <div key={key} className="flex flex-col">
              <div className="flex items-start">
                {isComplex && (
                  <button 
                    onClick={() => toggleExpand(key)} 
                    className="mt-[2px] -ml-4 w-4 h-4 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {isExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                  </button>
                )}
                <div className="flex-1">
                  {!isArray && <span className="text-purple-400">"{key}"</span>}
                  {!isArray && <span className="text-foreground mr-2">:</span>}
                  
                  {isComplex ? (
                    isExpanded ? (
                      <JsonViewer data={value} level={level + 1} />
                    ) : (
                      <button 
                        onClick={() => toggleExpand(key)}
                        className="text-gray-500 hover:text-gray-300 transition-colors"
                      >
                        {Array.isArray(value) ? `Array(${value.length}) [...]` : "{...}"}
                      </button>
                    )
                  ) : (
                    renderValue(value)
                  )}
                  {index < keys.length - 1 && <span className="text-foreground">,</span>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <span className="text-gray-400">{isArray ? "]" : "}"}</span>
    </div>
  );
}
