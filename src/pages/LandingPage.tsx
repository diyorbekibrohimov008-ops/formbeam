import { useEffect, useState } from "react";
import {
  CheckCircle2,
  FileText,
  FolderUp,
  Inbox,
  Send,
  ShieldCheck,
  Table2,
  Webhook,
  X,
  Zap,
} from "lucide-react";
import { api } from "../lib/api";
import type { WorkspaceDto } from "../lib/types";

interface LandingPageProps {
  workspace: WorkspaceDto | null;
  onEnterApp: (ws: WorkspaceDto) => void;
}

export function LandingPage({ workspace, onEnterApp }: LandingPageProps) {
  const [authMode, setAuthMode] = useState<"closed" | "login" | "register">("closed");
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  // Interactive Live Form Tester state
  const [testName, setTestName] = useState("Alex Rivera");
  const [testEmail, setTestEmail] = useState("alex@staticstudio.dev");
  const [testMessage, setTestMessage] = useState("Hi! Can we schedule a quick call next week?");
  const [testSubmitting, setTestSubmitting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    submissionId?: string;
    leadMagnetUrl?: string | null;
    discountCode?: string | null;
    error?: string;
  } | null>(null);

  const origin = typeof window !== "undefined" ? window.location.origin : "https://formbeam.netlify.app";

  useEffect(() => {
    if (authMode === "closed") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAuthMode("closed");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [authMode]);

  const handleLaunchDemo = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const { workspace: ws } = await api.launchDemo();
      onEnterApp(ws);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Could not open demo workspace");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    try {
      if (authMode === "register") {
        const { workspace: ws } = await api.register({
          name: authName,
          email: authEmail,
          password: authPassword,
        });
        onEnterApp(ws);
      } else {
        const { workspace: ws } = await api.login({
          email: authEmail,
          password: authPassword,
        });
        onEnterApp(ws);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLiveTestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTestSubmitting(true);
    setTestResult(null);
    try {
      const fd = new FormData();
      fd.append("name", testName);
      fd.append("email", testEmail);
      fd.append("message", testMessage);
      const res = await fetch("/f/ebook-download", {
        method: "POST",
        headers: { Accept: "application/json" },
        body: fd,
      });
      const data = await res.json();
      setTestResult(data);
    } catch (err) {
      setTestResult({ ok: false, error: err instanceof Error ? err.message : "Could not reach test endpoint" });
    } finally {
      setTestSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f6f7f9] text-[#111827]">
      {/* Clean top bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3 sm:gap-4 sm:px-6 sm:py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#3730a3] text-white">
              <Zap className="h-4 w-4" />
            </span>
            <span className="text-base font-bold tracking-tight text-slate-950">FormBeam</span>
            <span className="hidden rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-800 sm:inline-flex">
              Free forever
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {workspace ? (
              <button
                type="button"
                onClick={() => onEnterApp(workspace)}
                className="whitespace-nowrap rounded-lg bg-[#3730a3] px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-900 sm:px-4"
              >
                Open my forms
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setAuthError(null);
                    setAuthMode("login");
                  }}
                  className="whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 sm:px-3.5"
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={handleLaunchDemo}
                  disabled={authLoading}
                  className="whitespace-nowrap rounded-lg bg-[#3730a3] px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-900 disabled:opacity-60 sm:px-4"
                >
                  {authLoading ? "Opening..." : (
                    <>
                      <span className="sm:hidden">Try demo</span>
                      <span className="hidden sm:inline">Try demo workspace</span>
                    </>
                  )}
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero workbench */}
      <section className="workbench-grid border-b border-slate-200">
        <div className="mx-auto grid max-w-6xl items-start gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:py-16">
          {/* Left: crystal-clear explanation & 3 steps */}
          <div className="space-y-6 lg:col-span-7">
            <div className="space-y-4">
              <h1 className="text-3xl font-extrabold tracking-tight text-slate-950 sm:text-5xl sm:leading-[1.1]">
                Make any HTML contact form work without writing backend code.
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                Create a free form address, paste it into your website&apos;s{" "}
                <code className="rounded bg-white px-1.5 py-0.5 font-mono text-sm text-indigo-800 border border-slate-200">
                  &lt;form action=&quot;...&quot;&gt;
                </code>{" "}
                tag, and read every message, uploaded file, and auto-reply in one calm inbox.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleLaunchDemo}
                disabled={authLoading}
                className="inline-flex items-center gap-2 rounded-lg bg-[#3730a3] px-5 py-3 text-sm font-semibold text-white shadow-xs hover:bg-indigo-900 disabled:opacity-60"
              >
                <Inbox className="h-4 w-4" />
                {authLoading ? "Opening workspace..." : "Open live demo workspace"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthError(null);
                  setAuthMode("register");
                }}
                className="rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                Create free account
              </button>
            </div>

            {authError && authMode === "closed" && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                {authError}
              </div>
            )}

            {/* 3-step plain-English flow */}
            <div className="grid gap-3 pt-2 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-indigo-50 font-mono text-xs font-bold text-indigo-800">
                  1
                </span>
                <h2 className="mt-2.5 text-sm font-bold text-slate-950">Create a form URL</h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Name your form and get a private URL like <code className="font-mono text-slate-800">/f/contact</code>.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-indigo-50 font-mono text-xs font-bold text-indigo-800">
                  2
                </span>
                <h2 className="mt-2.5 text-sm font-bold text-slate-950">Paste into your site</h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Works on plain HTML, Webflow, Astro, Hugo, and Next.js with zero server setup.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-indigo-50 font-mono text-xs font-bold text-indigo-800">
                  3
                </span>
                <h2 className="mt-2.5 text-sm font-bold text-slate-950">Read messages here</h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  View replies, download files, auto-send PDFs, or sync to Google Sheets and Notion.
                </p>
              </div>
            </div>
          </div>

          {/* Right: Interactive try-it-right-now workbench */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 lg:col-span-5">
            <div className="border-b border-slate-100 pb-3.5">
              <h2 className="text-base font-bold text-slate-950">Try a live test submission</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Sends a real POST request to{" "}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-800">
                  {origin}/f/ebook-download
                </code>
              </p>
            </div>

            <form onSubmit={handleLiveTestSubmit} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700" htmlFor="test-name">
                  Your name
                </label>
                <input
                  id="test-name"
                  type="text"
                  required
                  value={testName}
                  onChange={(e) => setTestName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700" htmlFor="test-email">
                  Email address
                </label>
                <input
                  id="test-email"
                  type="email"
                  required
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700" htmlFor="test-msg">
                  Message
                </label>
                <textarea
                  id="test-msg"
                  rows={2}
                  value={testMessage}
                  onChange={(e) => setTestMessage(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                />
              </div>

              <button
                type="submit"
                disabled={testSubmitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#3730a3] px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-900 disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                {testSubmitting ? "Sending..." : "Send test message"}
              </button>
            </form>

            {testResult && (
              <div
                className={`mt-4 rounded-xl border p-3.5 text-xs ${
                  testResult.ok
                    ? "border-emerald-200 bg-emerald-50 text-emerald-950"
                    : "border-rose-200 bg-rose-50 text-rose-900"
                }`}
              >
                {testResult.ok ? (
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 font-semibold text-emerald-900">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      Saved cleanly to FormBeam
                    </div>
                    <p className="text-emerald-800">
                      This demo form also auto-generated a PDF guide for the sender.
                    </p>
                    {testResult.leadMagnetUrl && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <a
                          href={testResult.leadMagnetUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          Download generated PDF
                        </a>
                        {testResult.discountCode && (
                          <span className="rounded bg-white px-2 py-1 font-mono text-[11px] font-semibold text-emerald-900 border border-emerald-200">
                            Code: {testResult.discountCode}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div>Error: {testResult.error}</div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Everything included free */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-950">
              Everything included — $0/month forever
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              No monthly submission caps, no paywalled file uploads, and no credit card needed.
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700">
            Unlimited forms, messages, and automations
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: FolderUp,
              title: "File uploads built in",
              desc: "Accept PDFs, images, and briefs up to 4 MB per file right inside standard HTML forms.",
            },
            {
              icon: FileText,
              title: "Auto-reply PDFs",
              desc: "Automatically send a PDF guide or welcome code as soon as someone submits.",
            },
            {
              icon: Table2,
              title: "Sheets & Notion sync",
              desc: "Keep form messages and CRM status notes synced two ways without paying for Zapier.",
            },
            {
              icon: Webhook,
              title: "Signed webhooks & spam shield",
              desc: "Block spam bots with a hidden field and notify your own server with signed webhooks.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-[#3730a3]">
                  <Icon className="h-4.5 w-4.5" />
                </div>
                <h3 className="mt-3.5 text-sm font-bold text-slate-950">{item.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.desc}</p>
              </div>
            );
          })}
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-4 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-indigo-700" />
            <span>
              Export all your messages to CSV or JSON anytime. Open source and free forever.
            </span>
          </div>
          <button
            type="button"
            onClick={handleLaunchDemo}
            className="font-semibold text-[#3730a3] hover:underline"
          >
            Explore the demo workspace
          </button>
        </div>
      </section>

      {/* Sign in / Sign up Modal */}
      {authMode !== "closed" && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAuthMode("closed");
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-modal-title"
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 id="auth-modal-title" className="text-lg font-bold text-slate-950">
                {authMode === "register" ? "Create a free FormBeam account" : "Sign in to FormBeam"}
              </h2>
              <button
                type="button"
                onClick={() => setAuthMode("closed")}
                aria-label="Close modal"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-3.5">
              {authMode === "register" && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Workspace or site name
                  </label>
                  <input
                    type="text"
                    required
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    placeholder="My Portfolio Site"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Email</label>
                <input
                  type="email"
                  required
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder="you@yoursite.com"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              {authError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="w-full rounded-lg bg-[#3730a3] py-2.5 text-sm font-semibold text-white hover:bg-indigo-900 disabled:opacity-60"
              >
                {authLoading
                  ? "Working..."
                  : authMode === "register"
                    ? "Create free workspace"
                    : "Sign in"}
              </button>
            </form>

            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
              <button
                type="button"
                onClick={() => {
                  setAuthError(null);
                  setAuthMode(authMode === "register" ? "login" : "register");
                }}
                className="font-semibold text-[#3730a3] hover:underline"
              >
                {authMode === "register" ? "Already have an account? Sign in" : "Need an account? Create one"}
              </button>
              <button
                type="button"
                onClick={handleLaunchDemo}
                className="font-medium text-slate-600 hover:text-slate-900"
              >
                Use demo instead
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
