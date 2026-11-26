import { useEffect, useRef, useState } from "react";
import { Check, Copy, ArrowRightLeft } from "lucide-react";

type FrameworkKey = "html" | "nextjs" | "astro" | "hugo" | "webflow" | "curl";

interface SnippetPanelProps {
  endpointUrl: string;
  honeypotField: string;
  leadMagnetEnabled?: boolean;
}

export function SnippetPanel({
  endpointUrl,
  honeypotField,
  leadMagnetEnabled,
}: SnippetPanelProps) {
  const [tab, setTab] = useState<FrameworkKey>("html");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [legacyUrl, setLegacyUrl] = useState("https://formspree.io/f/xqkrabcd");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const snippets: Record<FrameworkKey, string> = {
    html: `<form action="${endpointUrl}" method="POST" enctype="multipart/form-data">
  <input type="text" name="name" placeholder="Jane Doe" required />
  <input type="email" name="email" placeholder="jane@company.com" required />
  <input type="file" name="attachment" />
  <!-- Hidden spam trap (invisible to real visitors) -->
  <input type="text" name="${honeypotField}" style="display:none" tabindex="-1" autocomplete="off" />
  <button type="submit">${leadMagnetEnabled ? "Send & Get PDF Guide" : "Send message"}</button>
</form>`,
    nextjs: `"use client";
import { useState } from "react";

export function ContactForm() {
  const [status, setStatus] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const res = await fetch("${endpointUrl}", {
      method: "POST",
      headers: { Accept: "application/json" },
      body: new FormData(e.currentTarget),
    });
    const data = await res.json();
    setStatus(data.ok ? "Sent! We received your message." : data.error);
  }

  return (
    <form onSubmit={onSubmit}>
      <input name="name" required />
      <input name="email" type="email" required />
      <input name="brief" type="file" />
      <input name="${honeypotField}" className="hidden" tabIndex={-1} />
      <button type="submit">Send message</button>
      {status && <p>{status}</p>}
    </form>
  );
}`,
    astro: `---
// src/components/ContactForm.astro
---
<form action="${endpointUrl}" method="POST" enctype="multipart/form-data">
  <input type="text" name="name" required />
  <input type="email" name="email" required />
  <input type="file" name="upload" />
  <input type="text" name="${honeypotField}" hidden tabindex="-1" />
  <button type="submit">Send</button>
</form>`,
    hugo: `<!-- layouts/shortcodes/formbeam.html -->
<form action="${endpointUrl}" method="POST" enctype="multipart/form-data">
  <input type="text" name="name" placeholder="Name" required />
  <input type="email" name="email" placeholder="Email" required />
  <input type="hidden" name="_next" value="{{ .Site.BaseURL }}thank-you/" />
  <input type="text" name="${honeypotField}" style="display:none" />
  <button type="submit">Send</button>
</form>`,
    webflow: `1. Open Webflow Designer and select your Form Block
2. Open Element Settings (D) -> Form Settings
3. Set Action: ${endpointUrl}
4. Set Method: POST
5. Optional: Add hidden Embed field <input type="text" name="${honeypotField}" style="display:none">
6. Publish — messages, file uploads, auto-reply PDFs, and Sheets/Notion sync work right away.`,
    curl: `curl -X POST "${endpointUrl}" \\
  -H "Accept: application/json" \\
  -F "name=Ada Lovelace" \\
  -F "email=ada@analyticalengine.dev" \\
  -F "company=Lovelace Computing"`,
  };

  const detectedLegacy = legacyUrl.includes("formspree.io")
    ? "Formspree"
    : legacyUrl.includes("usebasin.com")
      ? "Basin"
      : "old form URL";

  const copyCode = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore clipboard errors in non-secure contexts
    }
  };

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-[#141726] text-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#1b1f33] px-3.5 py-2.5">
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                { id: "html", label: "HTML" },
                { id: "nextjs", label: "Next.js" },
                { id: "astro", label: "Astro" },
                { id: "hugo", label: "Hugo" },
                { id: "webflow", label: "Webflow" },
                { id: "curl", label: "cURL" },
              ] as Array<{ id: FrameworkKey; label: string }>
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  tab === item.id
                    ? "bg-indigo-600 text-white"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => void copyCode("snippet", snippets[tab])}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs font-medium text-slate-100 hover:bg-slate-700"
          >
            {copiedKey === "snippet" ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copiedKey === "snippet" ? "Copied" : "Copy code"}
          </button>
        </div>
        <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-indigo-100/95">
          <code>{snippets[tab]}</code>
        </pre>
      </div>

      <details className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4">
        <summary className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-indigo-950">
          <ArrowRightLeft className="h-3.5 w-3.5 text-indigo-700" />
          Moving from Formspree or Basin? Swap your old URL here
        </summary>
        <div className="mt-3 grid items-center gap-2 md:grid-cols-[1fr_auto_1fr]">
          <input
            type="url"
            value={legacyUrl}
            onChange={(e) => setLegacyUrl(e.target.value)}
            placeholder="Paste https://formspree.io/f/... or https://usebasin.com/f/..."
            className="w-full rounded-lg border border-indigo-200 bg-white px-3 py-2 font-mono text-xs text-slate-800"
          />
          <span className="px-2 text-center text-xs font-medium text-indigo-900">
            Replace {detectedLegacy} with
          </span>
          <div className="flex items-center gap-2 rounded-lg border border-indigo-200 bg-white px-3 py-2">
            <code className="flex-1 truncate font-mono text-xs text-indigo-800">{endpointUrl}</code>
            <button
              type="button"
              onClick={() => void copyCode("url", endpointUrl)}
              className="shrink-0 text-xs font-semibold text-indigo-700 hover:text-indigo-950"
            >
              {copiedKey === "url" ? "Copied" : "Copy URL"}
            </button>
          </div>
        </div>
      </details>
    </div>
  );
}
