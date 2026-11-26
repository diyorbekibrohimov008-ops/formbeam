import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Code2,
  Copy,
  Download,
  FileDown,
  FileText,
  Inbox,
  LogOut,
  Mail,
  Plus,
  RefreshCw,
  Send,
  Settings,
  ShieldAlert,
  Sparkles,
  Table2,
  Trash2,
  Upload,
  Webhook,
  Workflow,
  X,
  Zap,
} from "lucide-react";
import { api } from "../lib/api";
import type {
  EmailDeliveryDto,
  FormDto,
  SubmissionDto,
  SubmissionStatus,
  SyncConnectionDto,
  SyncEventDto,
  SyncMirrorRowDto,
  SyncMode,
  SyncProvider,
  WebhookDeliveryDto,
  WebhookDto,
  WorkspaceDto,
} from "../lib/types";
import { SnippetPanel } from "../components/SnippetPanel";

interface DashboardPageProps {
  workspace: WorkspaceDto;
  onWorkspaceChange: (ws: WorkspaceDto | null) => void;
  onBackHome: () => void;
}

type ActiveTab = "messages" | "connect" | "auto-reply" | "automations";
type AutomationSubTab = "sync" | "webhooks";

export function DashboardPage({
  workspace,
  onWorkspaceChange,
  onBackHome,
}: DashboardPageProps) {
  const [forms, setForms] = useState<FormDto[]>([]);
  const [selectedFormId, setSelectedFormId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>("messages");
  const [autoSubTab, setAutoSubTab] = useState<AutomationSubTab>("sync");
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // Form detail data
  const [submissions, setSubmissions] = useState<SubmissionDto[]>([]);
  const [webhooks, setWebhooks] = useState<WebhookDto[]>([]);
  const [deliveries, setDeliveries] = useState<WebhookDeliveryDto[]>([]);
  const [emails, setEmails] = useState<EmailDeliveryDto[]>([]);
  const [syncConnections, setSyncConnections] = useState<SyncConnectionDto[]>([]);
  const [mirrorRows, setMirrorRows] = useState<SyncMirrorRowDto[]>([]);
  const [syncEvents, setSyncEvents] = useState<SyncEventDto[]>([]);

  // Filters
  const [spamFilter, setSpamFilter] = useState<"all" | "clean" | "spam">("clean");
  const [searchQuery, setSearchQuery] = useState("");

  // Modals & confirmations
  const [showNewFormModal, setShowNewFormModal] = useState(false);
  const [newFormName, setNewFormName] = useState("");
  const [newFormSlug, setNewFormSlug] = useState("");
  const [confirmDeleteFormId, setConfirmDeleteFormId] = useState<string | null>(null);

  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [wsNameDraft, setWsNameDraft] = useState(workspace.name);
  const [resendKeyDraft, setResendKeyDraft] = useState("");
  const [fromEmailDraft, setFromEmailDraft] = useState(workspace.fromEmail ?? "");

  const [showTestDrawer, setShowTestDrawer] = useState(false);
  const [testName, setTestName] = useState("Jordan Lee");
  const [testEmail, setTestEmail] = useState("jordan@staticmaker.dev");
  const [testMessage, setTestMessage] = useState("Testing our contact form with an attachment.");
  const [testHoneypot, setTestHoneypot] = useState("");
  const [testFile, setTestFile] = useState<File | null>(null);
  const [testBusy, setTestBusy] = useState(false);

  // Lead magnet form drafts
  const [lmEnabled, setLmEnabled] = useState(false);
  const [lmTitle, setLmTitle] = useState("");
  const [lmDiscount, setLmDiscount] = useState("");
  const [lmEmailField, setLmEmailField] = useState("email");
  const [lmSubject, setLmSubject] = useState("");
  const [lmBody, setLmBody] = useState("");
  const [lmCustomBodyText, setLmCustomBodyText] = useState(
    "Thanks for reaching out!\nHere is your free guide and checklist.",
  );

  // Setup drafts
  const [setupHoneypot, setSetupHoneypot] = useState("_gotcha");
  const [setupRedirect, setSetupRedirect] = useState("");
  const [setupOrigins, setSetupOrigins] = useState("*");

  // Webhook draft
  const [newWebhookUrl, setNewWebhookUrl] = useState("");

  // Sync config drafts
  const [syncTargets, setSyncTargets] = useState<
    Record<SyncProvider, { enabled: boolean; mode: SyncMode; targetId: string; targetName: string }>
  >({
    google_sheets: {
      enabled: false,
      mode: "sandbox",
      targetId: "",
      targetName: "Form Leads (Google Sheet)",
    },
    notion: {
      enabled: false,
      mode: "sandbox",
      targetId: "",
      targetName: "Form Leads (Notion DB)",
    },
  });
  const [syncTokens, setSyncTokens] = useState<Record<SyncProvider, string>>({
    google_sheets: "",
    notion: "",
  });

  // Inline submission CRM edits & remote mirror edits
  const [subDrafts, setSubDrafts] = useState<Record<string, { status: SubmissionStatus; notes: string }>>({});
  const [mirrorDrafts, setMirrorDrafts] = useState<Record<string, { status: SubmissionStatus; notes: string }>>({});
  const [copiedSlug, setCopiedSlug] = useState(false);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setWsNameDraft(workspace.name);
    setFromEmailDraft(workspace.fromEmail ?? "");
  }, [workspace.name, workspace.fromEmail]);

  useEffect(() => {
    const anyModal = showNewFormModal || showTestDrawer || showSettingsModal;
    if (!anyModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowNewFormModal(false);
        setShowTestDrawer(false);
        setShowSettingsModal(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showNewFormModal, showTestDrawer, showSettingsModal]);

  const notify = useCallback((text: string, kind: "ok" | "err" = "ok") => {
    setToast({ kind, text });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3400);
  }, []);

  const refreshWorkspace = useCallback(async () => {
    const { workspace: ws } = await api.getMe();
    onWorkspaceChange(ws);
  }, [onWorkspaceChange]);

  const loadForms = useCallback(async () => {
    const { forms: list } = await api.listForms();
    setForms(list);
    setSelectedFormId((prev) => {
      if (prev && list.some((f) => f.id === prev)) return prev;
      return list[0]?.id ?? null;
    });
    setLoading(false);
  }, []);

  const loadFormDetails = useCallback(async (formId: string) => {
    const [subRes, whRes, emRes, syncRes] = await Promise.all([
      api.listSubmissions(formId),
      api.listWebhooks(formId),
      api.listEmails(formId),
      api.getSyncState(formId),
    ]);
    setSubmissions(subRes.submissions);
    setWebhooks(whRes.webhooks);
    setDeliveries(whRes.deliveries);
    setEmails(emRes.emails);
    setSyncConnections(syncRes.connections);
    setMirrorRows(syncRes.mirrorRows);
    setSyncEvents(syncRes.events);

    const nextSubDrafts: Record<string, { status: SubmissionStatus; notes: string }> = {};
    for (const s of subRes.submissions) {
      nextSubDrafts[s.id] = { status: s.status, notes: s.notes };
    }
    setSubDrafts(nextSubDrafts);

    const nextMirrorDrafts: Record<string, { status: SubmissionStatus; notes: string }> = {};
    for (const r of syncRes.mirrorRows) {
      nextMirrorDrafts[r.id] = { status: r.remoteStatus, notes: r.remoteNotes };
    }
    setMirrorDrafts(nextMirrorDrafts);

    setSyncTargets((prev) => {
      const copy = { ...prev };
      for (const provider of ["google_sheets", "notion"] as SyncProvider[]) {
        const found = syncRes.connections.find((c) => c.provider === provider);
        if (found) {
          copy[provider] = {
            enabled: found.enabled,
            mode: found.mode,
            targetId: found.targetId ?? "",
            targetName:
              found.targetName ??
              (provider === "google_sheets" ? "Google Sheet" : "Notion Database"),
          };
        } else {
          copy[provider] = {
            enabled: false,
            mode: "sandbox",
            targetId: "",
            targetName:
              provider === "google_sheets"
                ? "Form Leads (Google Sheet)"
                : "Form Leads (Notion DB)",
          };
        }
      }
      return copy;
    });
  }, []);

  useEffect(() => {
    void loadForms();
  }, [loadForms]);

  const selectedForm = useMemo(
    () => forms.find((f) => f.id === selectedFormId) ?? null,
    [forms, selectedFormId],
  );

  useEffect(() => {
    setConfirmDeleteFormId(null);
    if (!selectedForm) return;
    setLmEnabled(selectedForm.leadMagnetEnabled);
    setLmTitle(selectedForm.leadMagnetTitle ?? "");
    setLmDiscount(selectedForm.leadMagnetDiscountCode ?? "");
    setLmEmailField(selectedForm.leadMagnetEmailField || "email");
    setLmSubject(selectedForm.leadMagnetSubject ?? "Your free download is ready, {{name}}");
    setLmBody(
      selectedForm.leadMagnetBody ??
        "Hi {{name}},\n\nDownload your guide here: {{download_url}}\nPromo code: {{discount_code}}",
    );
    setSetupHoneypot(selectedForm.honeypotField || "_gotcha");
    setSetupRedirect(selectedForm.redirectUrl ?? "");
    setSetupOrigins(selectedForm.allowedOrigins ?? "*");
    void loadFormDetails(selectedForm.id);
  }, [selectedForm, loadFormDetails]);

  const origin = typeof window !== "undefined" ? window.location.origin : "https://formbeam.netlify.app";
  const endpointUrl = selectedForm ? `${origin}/f/${selectedForm.slug}` : "";

  const filteredSubmissions = useMemo(() => {
    return submissions.filter((s) => {
      if (spamFilter === "clean" && s.isSpam) return false;
      if (spamFilter === "spam" && !s.isSpam) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        (s.submitterEmail ?? "").toLowerCase().includes(q) ||
        (s.submitterName ?? "").toLowerCase().includes(q) ||
        JSON.stringify(s.payload).toLowerCase().includes(q)
      );
    });
  }, [submissions, spamFilter, searchQuery]);

  const handleCreateForm = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const slug =
        newFormSlug.trim() ||
        newFormName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "");
      const { form } = await api.createForm({ name: newFormName.trim(), slug });
      setNewFormName("");
      setNewFormSlug("");
      setShowNewFormModal(false);
      await loadForms();
      setSelectedFormId(form.id);
      setActiveTab("connect");
      notify(`Created form /f/${form.slug}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not create form", "err");
    }
  };

  const handleDeleteForm = async () => {
    if (!selectedForm) return;
    if (confirmDeleteFormId !== selectedForm.id) {
      setConfirmDeleteFormId(selectedForm.id);
      return;
    }
    try {
      await api.deleteForm(selectedForm.id);
      setConfirmDeleteFormId(null);
      await loadForms();
      notify("Form deleted");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to delete form", "err");
    }
  };

  const handleSaveSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedForm) return;
    try {
      await api.updateForm(selectedForm.id, {
        honeypotField: setupHoneypot.trim() || "_gotcha",
        redirectUrl: setupRedirect.trim() || null,
        allowedOrigins: setupOrigins.trim() || "*",
      });
      await loadForms();
      notify("Spam and redirect settings saved");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not save settings", "err");
    }
  };

  const handleSaveLeadMagnet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedForm) return;
    try {
      await api.updateForm(selectedForm.id, {
        leadMagnetEnabled: lmEnabled,
        leadMagnetTitle: lmTitle.trim() || null,
        leadMagnetDiscountCode: lmDiscount.trim() || null,
        leadMagnetEmailField: lmEmailField.trim() || "email",
        leadMagnetSubject: lmSubject.trim() || null,
        leadMagnetBody: lmBody,
      });
      await loadForms();
      notify("Auto-reply PDF settings saved");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not save auto-reply settings", "err");
    }
  };

  const handleUploadLeadMagnet = async (file: File) => {
    if (!selectedForm) return;
    try {
      await api.uploadLeadMagnetFile(selectedForm.id, { file });
      await loadForms();
      notify(`Uploaded ${file.name}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "File upload failed", "err");
    }
  };

  const handleGeneratePdf = async () => {
    if (!selectedForm) return;
    try {
      await api.uploadLeadMagnetFile(selectedForm.id, {
        generateTitle: lmTitle.trim() || `${selectedForm.name} Guide`,
        discountCode: lmDiscount.trim() || undefined,
        bodyText: lmCustomBodyText,
      });
      await loadForms();
      notify("PDF guide generated and attached");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not generate PDF", "err");
    }
  };

  const handleAddWebhook = async (urlToSave: string) => {
    if (!selectedForm || !urlToSave.trim()) return;
    try {
      await api.createWebhook(selectedForm.id, urlToSave.trim());
      setNewWebhookUrl("");
      await loadFormDetails(selectedForm.id);
      notify("Webhook added");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not add webhook", "err");
    }
  };

  const handleRetryDelivery = async (deliveryId: string) => {
    if (!selectedForm) return;
    try {
      await api.retryWebhookDelivery(deliveryId);
      await loadFormDetails(selectedForm.id);
      notify("Webhook re-sent");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Retry failed", "err");
    }
  };

  const handleSaveSubmissionEdit = async (subId: string) => {
    if (!selectedForm) return;
    const draft = subDrafts[subId];
    if (!draft) return;
    try {
      await api.updateSubmission(subId, draft);
      await loadFormDetails(selectedForm.id);
      notify("Note saved");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not save note", "err");
    }
  };

  const handleSaveSyncConfig = async (provider: SyncProvider) => {
    if (!selectedForm) return;
    const cfg = syncTargets[provider];
    try {
      await api.upsertSyncConnection(selectedForm.id, provider, {
        enabled: cfg.enabled,
        mode: cfg.mode,
        targetId: cfg.targetId || null,
        targetName: cfg.targetName || null,
        apiToken: syncTokens[provider] ? syncTokens[provider] : undefined,
      });
      setSyncTokens((prev) => ({ ...prev, [provider]: "" }));
      await loadFormDetails(selectedForm.id);
      notify(
        `${provider === "google_sheets" ? "Google Sheets" : "Notion"} connection saved`,
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not save connection", "err");
    }
  };

  const handleSaveMirrorEdit = async (rowId: string) => {
    if (!selectedForm) return;
    const draft = mirrorDrafts[rowId];
    if (!draft) return;
    try {
      await api.updateMirrorRow(rowId, {
        remoteStatus: draft.status,
        remoteNotes: draft.notes,
      });
      await loadFormDetails(selectedForm.id);
      notify("Remote cell updated — click Sync now to pull it into Messages");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not update remote cell", "err");
    }
  };

  const handleRunTwoWaySync = async () => {
    if (!selectedForm) return;
    try {
      const res = await api.runTwoWaySync(selectedForm.id);
      await loadFormDetails(selectedForm.id);
      notify(
        `Sync finished: ${res.pushed} pushed, ${res.pulled} pulled, ${res.conflicts} conflicts resolved`,
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : "Sync failed", "err");
    }
  };

  const handleTestSubmission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedForm) return;
    setTestBusy(true);
    try {
      const fd = new FormData();
      fd.append("name", testName);
      fd.append("email", testEmail);
      fd.append("message", testMessage);
      if (testHoneypot.trim()) {
        fd.append(selectedForm.honeypotField || "_gotcha", testHoneypot.trim());
      }
      if (testFile) {
        fd.append("attachment", testFile);
      }
      const res = await fetch(`/f/${selectedForm.slug}`, {
        method: "POST",
        headers: { Accept: "application/json" },
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      setShowTestDrawer(false);
      setTestFile(null);
      setTestHoneypot("");
      await Promise.all([loadForms(), loadFormDetails(selectedForm.id), refreshWorkspace()]);
      notify(
        data.spamFiltered
          ? "Spam test caught by hidden field (filtered cleanly)"
          : "Test message received and saved",
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : "Test message failed", "err");
    } finally {
      setTestBusy(false);
    }
  };

  const handleSaveWorkspaceSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { workspace: updated } = await api.updateWorkspace({
        name: wsNameDraft.trim() || workspace.name,
        fromEmail: fromEmailDraft.trim() || null,
        resendApiKey: resendKeyDraft.trim() ? resendKeyDraft.trim() : undefined,
      });
      onWorkspaceChange(updated);
      setResendKeyDraft("");
      setShowSettingsModal(false);
      notify("Workspace settings saved");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not save settings", "err");
    }
  };

  const handleLogout = async () => {
    await api.logout();
    onWorkspaceChange(null);
  };

  const cleanCount = submissions.filter((s) => !s.isSpam).length;
  const activeAutomationCount =
    syncConnections.filter((c) => c.enabled).length + webhooks.length;

  return (
    <div className="min-h-screen overflow-x-clip bg-[#f6f7f9] text-[#111827]">
      {/* Top Workbench Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackHome}
              className="flex items-center gap-2 text-base font-bold tracking-tight text-slate-950"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#3730a3] text-white">
                <Zap className="h-4 w-4" />
              </span>
              FormBeam
            </button>
            <span className="hidden text-slate-300 sm:inline">/</span>
            <span className="hidden text-sm font-medium text-slate-700 sm:inline">
              {workspace.name}
            </span>
            <span className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-800">
              Free forever
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-600 md:flex">
              <span className="font-mono font-semibold tabular-nums text-slate-900">
                {workspace.monthlyUsed}
              </span>
              <span>messages this month (unlimited)</span>
            </div>

            <button
              type="button"
              onClick={() => setShowSettingsModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Settings className="h-3.5 w-3.5" />
              Settings
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
              title="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          className={`fixed right-4 bottom-4 z-50 max-w-md rounded-xl border px-4 py-3 text-xs font-medium shadow-lg ${
            toast.kind === "err"
              ? "border-rose-300 bg-rose-50 text-rose-900"
              : "border-indigo-200 bg-[#141726] text-white"
          }`}
        >
          {toast.text}
        </div>
      )}

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[260px_1fr]">
        {/* Left Sidebar: My Forms */}
        <aside className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">My forms ({forms.length})</h2>
            <button
              type="button"
              onClick={() => setShowNewFormModal(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-[#3730a3] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-900"
            >
              <Plus className="h-3.5 w-3.5" />
              New form
            </button>
          </div>

          {loading ? (
            <div className="rounded-xl border border-slate-200 bg-white p-5 text-xs text-slate-500">
              Loading your forms...
            </div>
          ) : forms.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center">
              <p className="text-xs font-medium text-slate-700">No forms yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Create your first form to get a URL you can paste into any website.
              </p>
              <button
                type="button"
                onClick={() => setShowNewFormModal(true)}
                className="mt-3 rounded-lg bg-[#3730a3] px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-900"
              >
                Create first form
              </button>
            </div>
          ) : (
            <div className="space-y-1.5">
              {forms.map((form) => {
                const active = form.id === selectedForm?.id;
                return (
                  <button
                    key={form.id}
                    type="button"
                    onClick={() => setSelectedFormId(form.id)}
                    className={`w-full rounded-xl border p-3 text-left transition ${
                      active
                        ? "border-[#3730a3] bg-indigo-50/70 shadow-xs"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-slate-950">
                        {form.name}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-slate-700">
                        {form.submissionCount ?? 0}
                      </span>
                    </div>
                    <div className="mt-1 truncate font-mono text-[11px] text-slate-500">
                      /f/{form.slug}
                    </div>
                    {(form.leadMagnetEnabled || (form.spamCount ?? 0) > 0) && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {form.leadMagnetEnabled && (
                          <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-800">
                            Auto-reply PDF
                          </span>
                        )}
                        {(form.spamCount ?? 0) > 0 && (
                          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                            {form.spamCount} spam blocked
                          </span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* Main Workspace */}
        <main className="min-w-0 space-y-5">
          {!selectedForm ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
              Select a form on the left or create a new one to view messages and copy your HTML code.
            </div>
          ) : (
            <>
              {/* Selected Form Header */}
              <section className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <h1 className="text-xl font-bold tracking-tight text-slate-950">
                      {selectedForm.name}
                    </h1>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Point your website form&apos;s <code className="font-mono text-slate-700">action</code> attribute to this address:
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <code className="max-w-full overflow-x-auto rounded-lg bg-[#141726] px-3 py-1.5 font-mono text-xs text-indigo-200">
                        POST {endpointUrl}
                      </code>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(endpointUrl);
                            setCopiedSlug(true);
                            if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
                            copyTimerRef.current = setTimeout(() => setCopiedSlug(false), 1600);
                          } catch {}
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        {copiedSlug ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        {copiedSlug ? "Copied" : "Copy URL"}
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowTestDrawer(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#3730a3] px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-900"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Send test message
                    </button>
                    <button
                      type="button"
                      onClick={handleDeleteForm}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-medium transition ${
                        confirmDeleteFormId === selectedForm.id
                          ? "border-rose-600 bg-rose-600 text-white"
                          : "border-rose-200 text-rose-600 hover:bg-rose-50"
                      }`}
                      title="Delete form"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {confirmDeleteFormId === selectedForm.id ? "Click again to delete" : ""}
                    </button>
                  </div>
                </div>

                {/* 4 Simple Plain-English Tabs */}
                <nav
                  aria-label="Form sections"
                  className="mt-5 flex flex-wrap gap-1.5 border-t border-slate-100 pt-4"
                >
                  {(
                    [
                      { id: "messages", label: "Messages", icon: Inbox, count: cleanCount },
                      { id: "connect", label: "Connect form", icon: Code2 },
                      { id: "auto-reply", label: "Auto-reply PDF", icon: Mail, count: emails.length },
                      {
                        id: "automations",
                        label: "Automations",
                        icon: Workflow,
                        count: activeAutomationCount,
                      },
                    ] as Array<{ id: ActiveTab; label: string; icon: typeof Inbox; count?: number }>
                  ).map((tabItem) => {
                    const Icon = tabItem.icon;
                    const active = activeTab === tabItem.id;
                    return (
                      <button
                        key={tabItem.id}
                        type="button"
                        onClick={() => setActiveTab(tabItem.id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                          active
                            ? "bg-[#141726] text-white"
                            : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {tabItem.label}
                        {typeof tabItem.count === "number" && (
                          <span
                            className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                              active ? "bg-indigo-500 text-white" : "bg-slate-200 text-slate-700"
                            }`}
                          >
                            {tabItem.count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </nav>
              </section>

              {/* TAB 1: MESSAGES */}
              {activeTab === "messages" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search by name, email, or message..."
                        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs sm:w-64"
                      />
                      <div className="flex items-center gap-1">
                        {(
                          [
                            { id: "clean", label: "Inbox" },
                            { id: "all", label: "All" },
                            { id: "spam", label: "Blocked spam" },
                          ] as const
                        ).map((filterItem) => (
                          <button
                            key={filterItem.id}
                            type="button"
                            onClick={() => setSpamFilter(filterItem.id)}
                            className={`rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                              spamFilter === filterItem.id
                                ? "bg-indigo-100 font-semibold text-indigo-950"
                                : "text-slate-600 hover:bg-slate-100"
                            }`}
                          >
                            {filterItem.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <a
                        href={`/api/forms/${selectedForm.id}/export?format=csv`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Export CSV
                      </a>
                      <a
                        href={`/api/forms/${selectedForm.id}/export?format=json`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Download className="h-3.5 w-3.5" />
                        JSON
                      </a>
                    </div>
                  </div>

                  {filteredSubmissions.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                      <p className="text-sm font-semibold text-slate-900">No messages here yet</p>
                      <p className="mt-1 text-xs text-slate-500">
                        Click <strong>Send test message</strong> above to try your form right now.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {filteredSubmissions.map((sub) => {
                        const draft = subDrafts[sub.id] ?? { status: sub.status, notes: sub.notes };
                        return (
                          <article
                            key={sub.id}
                            className={`rounded-2xl border bg-white p-5 ${
                              sub.isSpam ? "border-amber-300 bg-amber-50/40" : "border-slate-200"
                            }`}
                          >
                            <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-bold text-slate-950">
                                    {sub.submitterName || sub.submitterEmail || "Anonymous visitor"}
                                  </span>
                                  {sub.submitterEmail && (
                                    <span className="font-mono text-xs text-slate-500">
                                      {sub.submitterEmail}
                                    </span>
                                  )}
                                  {sub.isSpam && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                                      <ShieldAlert className="h-3 w-3" />
                                      Blocked spam
                                    </span>
                                  )}
                                </div>
                                <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                                  {new Date(sub.createdAt).toLocaleString()}
                                  {sub.remoteSheetRowId && ` | Sheet row ${sub.remoteSheetRowId}`}
                                  {sub.remoteNotionPageId && ` | Notion ${sub.remoteNotionPageId}`}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={async () => {
                                  await api.deleteSubmission(sub.id);
                                  await Promise.all([loadForms(), loadFormDetails(selectedForm.id)]);
                                  notify("Message deleted");
                                }}
                                className="text-xs font-medium text-slate-400 hover:text-rose-600"
                              >
                                Delete
                              </button>
                            </div>

                            <div className="grid gap-2 rounded-xl bg-slate-50 p-3.5 text-xs sm:grid-cols-2">
                              {Object.entries(sub.payload).map(([k, v]) => (
                                <div key={k} className="min-w-0">
                                  <span className="font-mono font-semibold text-slate-500">{k}: </span>
                                  <span className="break-words text-slate-900">
                                    {typeof v === "string" ? v : JSON.stringify(v)}
                                  </span>
                                </div>
                              ))}
                            </div>

                            {sub.files.length > 0 && (
                              <div className="mt-3 flex flex-wrap gap-2">
                                {sub.files.map((f) => (
                                  <a
                                    key={f.id}
                                    href={`/api/files/${f.id}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-100"
                                  >
                                    <FileDown className="h-3.5 w-3.5" />
                                    {f.filename} ({Math.max(1, Math.round(f.sizeBytes / 1024))} KB)
                                  </a>
                                ))}
                              </div>
                            )}

                            {!sub.isSpam && (
                              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                                <select
                                  value={draft.status}
                                  onChange={(e) =>
                                    setSubDrafts((prev) => ({
                                      ...prev,
                                      [sub.id]: { ...draft, status: e.target.value as SubmissionStatus },
                                    }))
                                  }
                                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium"
                                >
                                  <option value="new">New</option>
                                  <option value="qualified">Qualified</option>
                                  <option value="contacted">Contacted</option>
                                  <option value="archived">Archived</option>
                                </select>
                                <input
                                  type="text"
                                  value={draft.notes}
                                  onChange={(e) =>
                                    setSubDrafts((prev) => ({
                                      ...prev,
                                      [sub.id]: { ...draft, notes: e.target.value },
                                    }))
                                  }
                                  placeholder="Add a note (also syncs to Google Sheets & Notion)..."
                                  className="min-w-[180px] flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleSaveSubmissionEdit(sub.id)}
                                  className="rounded-lg bg-[#141726] px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                                >
                                  Save note
                                </button>
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: CONNECT FORM */}
              {activeTab === "connect" && (
                <div className="space-y-5">
                  <div className="rounded-2xl border border-slate-200 bg-white p-6">
                    <h2 className="text-base font-bold text-slate-950">
                      Copy and paste into your website
                    </h2>
                    <p className="mt-1 mb-4 text-xs text-slate-600">
                      Choose your site tool below. Standard HTML forms, file uploads, and fetch requests work out of the box.
                    </p>
                    <SnippetPanel
                      endpointUrl={endpointUrl}
                      honeypotField={selectedForm.honeypotField}
                      leadMagnetEnabled={selectedForm.leadMagnetEnabled}
                    />
                  </div>

                  <details className="rounded-2xl border border-slate-200 bg-white p-5">
                    <summary className="cursor-pointer text-sm font-bold text-slate-950">
                      Advanced spam trap, thank-you redirect, and domain lock
                    </summary>
                    <form onSubmit={handleSaveSetup} className="mt-4 space-y-4">
                      <div className="grid gap-4 sm:grid-cols-3">
                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-700">
                            Hidden spam field name
                          </label>
                          <input
                            type="text"
                            value={setupHoneypot}
                            onChange={(e) => setSetupHoneypot(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-700">
                            Thank-you redirect URL (optional)
                          </label>
                          <input
                            type="url"
                            value={setupRedirect}
                            onChange={(e) => setSetupRedirect(e.target.value)}
                            placeholder="https://yoursite.com/thank-you"
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-700">
                            Allowed website domains (* for any)
                          </label>
                          <input
                            type="text"
                            value={setupOrigins}
                            onChange={(e) => setSetupOrigins(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                          />
                        </div>
                      </div>
                      <button
                        type="submit"
                        className="rounded-lg bg-[#3730a3] px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-900"
                      >
                        Save settings
                      </button>
                    </form>
                  </details>
                </div>
              )}

              {/* TAB 3: AUTO-REPLY PDF */}
              {activeTab === "auto-reply" && (
                <div className="grid gap-6 lg:grid-cols-2">
                  <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="text-base font-bold text-slate-950">
                          Auto-send a PDF when someone submits
                        </h2>
                        <p className="mt-0.5 text-xs text-slate-600">
                          Great for ebooks, checklists, or welcome coupons — no Mailchimp needed.
                        </p>
                      </div>
                      <label className="inline-flex shrink-0 cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800">
                        <input
                          type="checkbox"
                          checked={lmEnabled}
                          onChange={(e) => setLmEnabled(e.target.checked)}
                          className="h-4 w-4 rounded accent-[#3730a3]"
                        />
                        Enabled
                      </label>
                    </div>

                    <div className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/50 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-indigo-950">
                          File attached: {selectedForm.leadMagnetFilename ?? "None yet"}
                        </span>
                        <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-indigo-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-50">
                          <Upload className="h-3.5 w-3.5" />
                          Upload PDF
                          <input
                            type="file"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) void handleUploadLeadMagnet(file);
                            }}
                          />
                        </label>
                      </div>
                      <textarea
                        rows={2}
                        value={lmCustomBodyText}
                        onChange={(e) => setLmCustomBodyText(e.target.value)}
                        className="w-full rounded-lg border border-indigo-200 bg-white px-3 py-2 text-xs"
                        placeholder="Write short text to turn into a downloadable PDF..."
                      />
                      <button
                        type="button"
                        onClick={handleGeneratePdf}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#3730a3] px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-900"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Generate PDF from text above
                      </button>
                    </div>

                    <form onSubmit={handleSaveLeadMagnet} className="space-y-3">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-700">
                            Guide title
                          </label>
                          <input
                            type="text"
                            value={lmTitle}
                            onChange={(e) => setLmTitle(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-700">
                            Promo code (optional)
                          </label>
                          <input
                            type="text"
                            value={lmDiscount}
                            onChange={(e) => setLmDiscount(e.target.value)}
                            placeholder="WELCOME20"
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                          />
                        </div>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-700">
                            Email field name in your form
                          </label>
                          <input
                            type="text"
                            value={lmEmailField}
                            onChange={(e) => setLmEmailField(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-700">
                            Email subject
                          </label>
                          <input
                            type="text"
                            value={lmSubject}
                            onChange={(e) => setLmSubject(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                          Email body (you can use {"{{name}}"}, {"{{download_url}}"}, {"{{discount_code}}"})
                        </label>
                        <textarea
                          rows={4}
                          value={lmBody}
                          onChange={(e) => setLmBody(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                        />
                      </div>
                      <button
                        type="submit"
                        className="rounded-lg bg-[#141726] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                      >
                        Save auto-reply settings
                      </button>
                    </form>
                  </div>

                  {/* Sent Auto-Replies Outbox */}
                  <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-base font-bold text-slate-950">
                        Sent auto-replies ({emails.length})
                      </h2>
                      <span className="text-[11px] text-slate-500">
                        {workspace.hasResendKey
                          ? "Live email via Resend"
                          : "Preview mode (add a Resend key in Settings for live email)"}
                      </span>
                    </div>

                    {emails.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        No auto-reply emails sent yet. Turn on Auto-reply PDF on the left and click Send test message.
                      </p>
                    ) : (
                      <div className="max-h-[540px] space-y-3 overflow-y-auto pr-1">
                        {emails.map((em) => (
                          <div key={em.id} className="space-y-2 rounded-xl border border-slate-200 p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="text-xs font-bold text-slate-900">
                                To: {em.recipientEmail}
                              </div>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                  em.status === "sent"
                                    ? "bg-emerald-100 text-emerald-800"
                                    : em.status === "failed"
                                      ? "bg-rose-100 text-rose-800"
                                      : "bg-indigo-100 text-indigo-800"
                                }`}
                              >
                                {em.transport} ({em.status})
                              </span>
                            </div>
                            <div className="text-xs font-medium text-slate-700">{em.subject}</div>
                            <pre className="whitespace-pre-wrap rounded-lg border border-slate-100 bg-slate-50 p-3 font-sans text-xs leading-relaxed text-slate-700">
                              {em.htmlBody
                                .replace(/<\/(p|div|li|tr|h[1-6]|br\s*\/?)>/gi, "\n")
                                .replace(/<[^>]+>/g, "")
                                .replace(/&nbsp;/g, " ")
                                .replace(/&amp;/g, "&")
                                .replace(/&lt;/g, "<")
                                .replace(/&gt;/g, ">")
                                .trim()}
                            </pre>
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                              {em.discountCode && (
                                <span className="rounded bg-amber-100 px-2 py-0.5 font-mono text-[11px] text-amber-900">
                                  Code: {em.discountCode}
                                </span>
                              )}
                              <a
                                href={`/d/${em.downloadToken}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#3730a3] hover:underline"
                              >
                                <FileText className="h-3.5 w-3.5" />
                                Download {em.attachmentFilename ?? "Attachment"}
                              </a>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 4: AUTOMATIONS (Google Sheets & Notion Sync + Webhooks) */}
              {activeTab === "automations" && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setAutoSubTab("sync")}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                          autoSubTab === "sync"
                            ? "bg-indigo-50 text-indigo-950 border border-indigo-200"
                            : "text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        <Table2 className="h-3.5 w-3.5" />
                        Google Sheets &amp; Notion Sync ({syncConnections.filter((c) => c.enabled).length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setAutoSubTab("webhooks")}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                          autoSubTab === "webhooks"
                            ? "bg-indigo-50 text-indigo-950 border border-indigo-200"
                            : "text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        <Webhook className="h-3.5 w-3.5" />
                        Webhooks ({webhooks.length})
                      </button>
                    </div>
                    <span className="text-xs text-slate-500">All automations are included free</span>
                  </div>

                  {autoSubTab === "sync" ? (
                    <div className="space-y-6">
                      <div className="grid gap-5 lg:grid-cols-2">
                        {(["google_sheets", "notion"] as SyncProvider[]).map((provider) => {
                          const cfg = syncTargets[provider];
                          const conn = syncConnections.find((c) => c.provider === provider);
                          const label = provider === "google_sheets" ? "Google Sheets" : "Notion Database";
                          return (
                            <div
                              key={provider}
                              className="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div>
                                  <h3 className="font-bold text-slate-950">{label}</h3>
                                  <p className="text-[11px] text-slate-500">
                                    {conn?.lastSyncedAt
                                      ? `Last synced ${new Date(conn.lastSyncedAt).toLocaleString()}`
                                      : "Not synced yet"}
                                  </p>
                                </div>
                                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold">
                                  <input
                                    type="checkbox"
                                    checked={cfg.enabled}
                                    onChange={(e) =>
                                      setSyncTargets((prev) => ({
                                        ...prev,
                                        [provider]: { ...cfg, enabled: e.target.checked },
                                      }))
                                    }
                                    className="h-4 w-4 rounded accent-[#3730a3]"
                                  />
                                  Enabled
                                </label>
                              </div>

                              <div className="grid gap-2.5 sm:grid-cols-2">
                                <div>
                                  <label className="mb-1 block text-[11px] font-medium text-slate-600">
                                    Mode
                                  </label>
                                  <select
                                    value={cfg.mode}
                                    onChange={(e) =>
                                      setSyncTargets((prev) => ({
                                        ...prev,
                                        [provider]: { ...cfg, mode: e.target.value as SyncMode },
                                      }))
                                    }
                                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                                  >
                                    <option value="sandbox">Practice mirror (instant)</option>
                                    <option value="live_api">Live {label} API</option>
                                  </select>
                                </div>
                                <div>
                                  <label className="mb-1 block text-[11px] font-medium text-slate-600">
                                    Sheet or database name
                                  </label>
                                  <input
                                    type="text"
                                    value={cfg.targetName}
                                    onChange={(e) =>
                                      setSyncTargets((prev) => ({
                                        ...prev,
                                        [provider]: { ...cfg, targetName: e.target.value },
                                      }))
                                    }
                                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                                  />
                                </div>
                              </div>

                              {cfg.mode === "live_api" && (
                                <div className="grid gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2">
                                  <div>
                                    <label className="mb-1 block text-[11px] font-medium text-slate-700">
                                      {provider === "google_sheets" ? "Spreadsheet ID" : "Notion Database ID"}
                                    </label>
                                    <input
                                      type="text"
                                      value={cfg.targetId}
                                      onChange={(e) =>
                                        setSyncTargets((prev) => ({
                                          ...prev,
                                          [provider]: { ...cfg, targetId: e.target.value },
                                        }))
                                      }
                                      placeholder={
                                        provider === "google_sheets" ? "1BxiMVs0XRA5nFMd..." : "32-char DB UUID"
                                      }
                                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                                    />
                                  </div>
                                  <div>
                                    <label className="mb-1 block text-[11px] font-medium text-slate-700">
                                      {provider === "google_sheets" ? "Google OAuth Token" : "Notion Token"}
                                      {conn?.hasApiToken && " (saved)"}
                                    </label>
                                    <input
                                      type="password"
                                      value={syncTokens[provider]}
                                      onChange={(e) =>
                                        setSyncTokens((prev) => ({ ...prev, [provider]: e.target.value }))
                                      }
                                      placeholder={conn?.hasApiToken ? "Leave blank to keep" : "Paste token..."}
                                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                                    />
                                  </div>
                                </div>
                              )}

                              <button
                                type="button"
                                onClick={() => handleSaveSyncConfig(provider)}
                                className="rounded-lg bg-[#141726] px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                              >
                                Save {label}
                              </button>
                            </div>
                          );
                        })}
                      </div>

                      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <h3 className="text-base font-bold text-slate-950">
                              Two-way table mirror ({mirrorRows.length} rows)
                            </h3>
                            <p className="text-xs text-slate-500">
                              Edit a status or note below to simulate editing inside Google Sheets or Notion, then click Sync now.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={handleRunTwoWaySync}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#3730a3] px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-900"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            Sync now
                          </button>
                        </div>

                        {mirrorRows.length === 0 ? (
                          <p className="text-xs text-slate-500">
                            Enable Google Sheets or Notion above and send a test message to see synced rows here.
                          </p>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-left text-xs">
                              <thead>
                                <tr className="border-b border-slate-200 text-slate-500">
                                  <th className="py-2 pr-3 font-semibold">Remote ID</th>
                                  <th className="py-2 pr-3 font-semibold">Contact</th>
                                  <th className="py-2 pr-3 font-semibold">Remote status</th>
                                  <th className="py-2 pr-3 font-semibold">Remote notes</th>
                                  <th className="py-2 font-semibold">Action</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {mirrorRows.map((row) => {
                                  const draft = mirrorDrafts[row.id] ?? {
                                    status: row.remoteStatus,
                                    notes: row.remoteNotes,
                                  };
                                  return (
                                    <tr key={row.id}>
                                      <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-500">
                                        {row.externalRecordId}
                                      </td>
                                      <td className="py-2.5 pr-3 font-medium text-slate-900">
                                        {String(row.remoteData.email ?? row.remoteData.name ?? row.submissionId)}
                                      </td>
                                      <td className="py-2.5 pr-3">
                                        <select
                                          value={draft.status}
                                          onChange={(e) =>
                                            setMirrorDrafts((prev) => ({
                                              ...prev,
                                              [row.id]: {
                                                ...draft,
                                                status: e.target.value as SubmissionStatus,
                                              },
                                            }))
                                          }
                                          className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                                        >
                                          <option value="new">new</option>
                                          <option value="qualified">qualified</option>
                                          <option value="contacted">contacted</option>
                                          <option value="archived">archived</option>
                                        </select>
                                      </td>
                                      <td className="py-2.5 pr-3">
                                        <input
                                          type="text"
                                          value={draft.notes}
                                          onChange={(e) =>
                                            setMirrorDrafts((prev) => ({
                                              ...prev,
                                              [row.id]: { ...draft, notes: e.target.value },
                                            }))
                                          }
                                          placeholder="Edit remote note..."
                                          className="w-full min-w-[160px] rounded border border-slate-300 px-2.5 py-1 text-xs"
                                        />
                                      </td>
                                      <td className="py-2.5">
                                        <button
                                          type="button"
                                          onClick={() => handleSaveMirrorEdit(row.id)}
                                          className="rounded bg-[#141726] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-700"
                                        >
                                          Save cell
                                        </button>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>

                      {syncEvents.length > 0 && (
                        <details className="rounded-2xl border border-slate-200 bg-white p-5">
                          <summary className="cursor-pointer text-sm font-bold text-slate-950">
                            Sync history ({syncEvents.length} events)
                          </summary>
                          <div className="mt-3 max-h-60 space-y-2 overflow-y-auto">
                            {syncEvents.map((ev) => (
                              <div
                                key={ev.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs"
                              >
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                                      ev.direction === "inbound_pull"
                                        ? "bg-sky-100 text-sky-800"
                                        : ev.direction === "conflict_resolved"
                                          ? "bg-amber-100 text-amber-800"
                                          : "bg-indigo-100 text-indigo-800"
                                    }`}
                                  >
                                    {ev.direction}
                                  </span>
                                  <span className="text-slate-700">{ev.summary}</span>
                                </div>
                                <span className="font-mono text-[11px] text-slate-400">
                                  {new Date(ev.createdAt).toLocaleTimeString()}
                                </span>
                              </div>
                            ))}
                          </div>
                        </details>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-6">
                      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h3 className="text-base font-bold text-slate-950">
                              Notify your own server (signed webhooks)
                            </h3>
                            <p className="text-xs text-slate-500">
                              Every request includes an HMAC signature header so your backend can verify it came from FormBeam.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              handleAddWebhook(`${origin}/api/webhook-echo/${selectedForm.id}`)
                            }
                            className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-100"
                          >
                            + Add built-in test receiver
                          </button>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <input
                            type="url"
                            value={newWebhookUrl}
                            onChange={(e) => setNewWebhookUrl(e.target.value)}
                            placeholder="https://your-app.com/webhooks/formbeam"
                            className="min-w-[220px] flex-1 rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => handleAddWebhook(newWebhookUrl)}
                            className="rounded-lg bg-[#3730a3] px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-900"
                          >
                            Add webhook
                          </button>
                        </div>

                        <div className="space-y-2">
                          {webhooks.map((wh) => (
                            <div
                              key={wh.id}
                              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs"
                            >
                              <div className="min-w-0">
                                <div className="truncate font-mono font-semibold text-slate-900">
                                  {wh.url}
                                </div>
                                <div className="font-mono text-[11px] text-slate-500">
                                  Secret: {wh.secret}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={async () => {
                                  await api.deleteWebhook(wh.id);
                                  await loadFormDetails(selectedForm.id);
                                  notify("Webhook removed");
                                }}
                                className="font-medium text-rose-600 hover:underline"
                              >
                                Remove
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="rounded-2xl border border-slate-200 bg-white p-6">
                        <h3 className="mb-4 text-base font-bold text-slate-950">
                          Recent webhook deliveries ({deliveries.length})
                        </h3>
                        {deliveries.length === 0 ? (
                          <p className="text-xs text-slate-500">No webhook deliveries yet.</p>
                        ) : (
                          <div className="space-y-3">
                            {deliveries.map((d) => (
                              <div
                                key={d.id}
                                className="space-y-2 rounded-xl border border-slate-200 p-4 text-xs"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span
                                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                        d.status === "success"
                                          ? "bg-emerald-100 text-emerald-800"
                                          : "bg-rose-100 text-rose-800"
                                      }`}
                                    >
                                      {d.responseStatus ?? "ERR"} {d.status}
                                    </span>
                                    <span className="break-all font-mono text-slate-700">
                                      {d.requestUrl}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-3">
                                    <span className="font-mono text-slate-400">
                                      {d.durationMs ?? 0}ms
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleRetryDelivery(d.id)}
                                      className="inline-flex items-center gap-1 font-semibold text-[#3730a3] hover:underline"
                                    >
                                      <RefreshCw className="h-3 w-3" />
                                      Retry
                                    </button>
                                  </div>
                                </div>
                                <div className="truncate font-mono text-[11px] text-slate-500">
                                  {d.signature}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Modal: Create New Form */}
      {showNewFormModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowNewFormModal(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-950">Create a new form</h2>
              <button
                type="button"
                onClick={() => setShowNewFormModal(false)}
                aria-label="Close"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateForm} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Form name</label>
                <input
                  type="text"
                  required
                  value={newFormName}
                  onChange={(e) => {
                    setNewFormName(e.target.value);
                    setNewFormSlug(
                      e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, "-")
                        .replace(/^-|-$/g, ""),
                    );
                  }}
                  placeholder="Contact Form"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Short URL slug (/f/your-slug)
                </label>
                <input
                  type="text"
                  required
                  pattern="[a-z0-9-]+"
                  value={newFormSlug}
                  onChange={(e) => setNewFormSlug(e.target.value.toLowerCase())}
                  placeholder="contact-form"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewFormModal(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#3730a3] px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-900"
                >
                  Create form
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Send Test Message */}
      {showTestDrawer && selectedForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowTestDrawer(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-950">Send a test message</h2>
                <p className="font-mono text-xs text-slate-500">POST /f/{selectedForm.slug}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowTestDrawer(false)}
                aria-label="Close"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleTestSubmission} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Name</label>
                  <input
                    type="text"
                    required
                    value={testName}
                    onChange={(e) => setTestName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Email</label>
                  <input
                    type="email"
                    required
                    value={testEmail}
                    onChange={(e) => setTestEmail(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Message</label>
                <textarea
                  rows={2}
                  value={testMessage}
                  onChange={(e) => setTestMessage(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Attach a file (optional, up to 4 MB)
                </label>
                <input
                  type="file"
                  onChange={(e) => setTestFile(e.target.files?.[0] ?? null)}
                  className="block w-full text-xs text-slate-600"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-amber-700">
                  Optional spam test ({selectedForm.honeypotField} — leave blank for a real message)
                </label>
                <input
                  type="text"
                  value={testHoneypot}
                  onChange={(e) => setTestHoneypot(e.target.value)}
                  placeholder="Type anything here to test spam blocking"
                  className="w-full rounded-lg border border-amber-300 bg-amber-50/50 px-3 py-2 font-mono text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowTestDrawer(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={testBusy}
                  className="rounded-lg bg-[#3730a3] px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-900 disabled:opacity-60"
                >
                  {testBusy ? "Sending..." : "Send test message"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Workspace Settings */}
      {showSettingsModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowSettingsModal(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-950">Workspace settings</h2>
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                aria-label="Close"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-5 rounded-xl border border-indigo-200 bg-indigo-50/60 p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-indigo-950">100% Free Forever</span>
                <span className="font-mono text-sm font-bold text-indigo-900">$0/mo</span>
              </div>
              <p className="mt-1 text-xs text-indigo-900/80">
                Unlimited messages, file uploads, auto-reply PDFs, signed webhooks, and Google Sheets or Notion two-way sync are all unlocked.
              </p>
            </div>

            <form onSubmit={handleSaveWorkspaceSettings} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Workspace name
                </label>
                <input
                  type="text"
                  required
                  value={wsNameDraft}
                  onChange={(e) => setWsNameDraft(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Resend API key (optional, for live emails)
                  </label>
                  <input
                    type="password"
                    value={resendKeyDraft}
                    onChange={(e) => setResendKeyDraft(e.target.value)}
                    placeholder={workspace.hasResendKey ? "Saved (leave blank to keep)" : "re_..."}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Sender From address
                  </label>
                  <input
                    type="text"
                    value={fromEmailDraft}
                    onChange={(e) => setFromEmailDraft(e.target.value)}
                    placeholder="FormBeam <hello@yourdomain.com>"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSettingsModal(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#3730a3] px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-900"
                >
                  Save changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
