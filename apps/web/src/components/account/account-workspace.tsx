"use client";

import {
  CheckCircle2,
  CircleUserRound,
  Cpu,
  Heart,
  Layers,
  LogOut,
  Moon,
  Scale,
  ShieldCheck,
  Sun,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { setTheme, useTheme } from "@/lib/theme";
import {
  useAccountActions,
  useLibrary,
  useSources,
  useWorkspace,
} from "@/lib/workspace-store";

export function AccountWorkspace() {
  const workspace = useWorkspace();
  const library = useLibrary();
  const sourcesQuery = useSources();
  const accountMutation = useAccountActions();

  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [handleInput, setHandleInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const theme = useTheme();

  const signedInHandle = workspace.handle;
  const sources = sourcesQuery.data;

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const cleaned = handleInput.trim();
    if (!/^[a-zA-Z0-9_]{3,32}$/.test(cleaned)) {
      setFeedback({
        kind: "err",
        text: "Handle must be 3–32 characters using letters, numbers, or underscores.",
      });
      return;
    }
    if (passwordInput.length < 12 || passwordInput.length > 128) {
      setFeedback({
        kind: "err",
        text: "Password must be 12–128 characters long.",
      });
      return;
    }
    try {
      const res = await accountMutation.mutateAsync({
        action: authMode,
        handle: cleaned,
        password: passwordInput,
      });
      setPasswordInput("");
      setFeedback({
        kind: "ok",
        text:
          authMode === "register"
            ? `Account @${res.handle} created and isolated workspace active.`
            : `Signed in as @${res.handle}. Your saved Vault and workspace are loaded.`,
      });
    } catch (err) {
      setFeedback({
        kind: "err",
        text: err instanceof Error ? err.message : "Authentication failed.",
      });
    }
  };

  const handleLogout = async () => {
    setFeedback(null);
    try {
      await accountMutation.mutateAsync({ action: "logout" });
      setFeedback({
        kind: "ok",
        text: "Signed out. Switched back to an isolated local browser session.",
      });
    } catch (err) {
      setFeedback({
        kind: "err",
        text: err instanceof Error ? err.message : "Could not sign out.",
      });
    }
  };

  const handleThemeSwitch = (next: "dark" | "light") => {
    setTheme(next);
  };

  return (
    <div className="mx-auto w-full max-w-[1400px] px-[var(--app-gutter)] py-6 lg:py-8">
      <PageHeader
        eyebrow="Identity · Preferences · Providers"
        title="Account &"
        accent="settings."
        subtitle="Manage optional local accounts with isolated per-owner storage, customize appearance, and inspect active AI and retailer providers."
      />

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* LEFT COLUMN: Authentication & Session Isolation */}
        <section className="space-y-5 lg:col-span-7">
          <div className="rounded-2xl border border-border bg-surface p-6 shadow-[var(--shadow-sm)]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="grid h-11 w-11 place-items-center rounded-xl border border-border bg-surface-2 text-cyan-text">
                  <CircleUserRound className="h-6 w-6" aria-hidden />
                </div>
                <div>
                  <p className="text-[12.5px] font-medium text-fg-3">
                    {signedInHandle ? "Authenticated Owner" : "Anonymous Local Session"}
                  </p>
                  <h2 className="text-lg font-semibold text-fg">
                    {signedInHandle ? `@${signedInHandle}` : "Browser-owned workspace"}
                  </h2>
                </div>
              </div>

              {signedInHandle && (
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  disabled={accountMutation.isPending}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-surface-2 px-3.5 text-xs font-semibold text-fg hover:border-danger/50 hover:text-danger"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden />
                  Sign out
                </button>
              )}
            </div>

            <p className="mt-3 text-xs leading-relaxed text-fg-2">
              {signedInHandle
                ? "Your Vault, Compare pair, analysis history, and Studio mixes are isolated to your account owner key in SQLite and persist across sessions."
                : "Your Vault and workspace are stored under an opaque HttpOnly browser cookie (amo_local). Sign in or create a handle below to keep a separate password-protected workspace."}
            </p>

            {feedback && (
              <div
                role={feedback.kind === "err" ? "alert" : "status"}
                className={`mt-4 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                  feedback.kind === "err"
                    ? "border-danger/40 bg-danger/10 text-danger"
                    : "border-success/40 bg-success-soft/40 text-success"
                }`}
              >
                {feedback.text}
              </div>
            )}

            {!signedInHandle && (
              <form onSubmit={handleAuthSubmit} className="mt-5 space-y-4">
                <div className="inline-flex rounded-xl border border-border bg-surface-2 p-1">
                  <button
                    type="button"
                    onClick={() => setAuthMode("login")}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                      authMode === "login" ? "bg-surface text-fg shadow-sm" : "text-fg-2 hover:text-fg"
                    }`}
                  >
                    Sign in
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthMode("register")}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                      authMode === "register" ? "bg-surface text-fg shadow-sm" : "text-fg-2 hover:text-fg"
                    }`}
                  >
                    Create account
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block text-xs">
                    <span className="text-[13px] font-medium text-fg-3">Handle</span>
                    <input
                      type="text"
                      value={handleInput}
                      onChange={(e) => setHandleInput(e.target.value)}
                      placeholder="e.g. abhay_studio"
                      autoComplete="username"
                      required
                      className="mt-1.5 h-10 w-full rounded-xl border border-border bg-surface-2 px-3 text-sm text-fg placeholder:text-fg-3 focus:border-cyan focus:outline-none"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="text-[13px] font-medium text-fg-3">
                      Password (12+ chars)
                    </span>
                    <input
                      type="password"
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder="Minimum 12 characters"
                      autoComplete={authMode === "register" ? "new-password" : "current-password"}
                      required
                      className="mt-1.5 h-10 w-full rounded-xl border border-border bg-surface-2 px-3 text-sm text-fg placeholder:text-fg-3 focus:border-cyan focus:outline-none"
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={accountMutation.isPending}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-accent px-5 text-xs font-semibold text-accent-fg shadow-[var(--shadow-glow)] hover:brightness-110 disabled:opacity-50"
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden />
                  {accountMutation.isPending
                    ? "Authenticating…"
                    : authMode === "register"
                      ? "Create isolated account"
                      : "Sign in to workspace"}
                </button>
              </form>
            )}
          </div>

          {/* Preferences */}
          <div
            id="preferences"
            className="rounded-2xl border border-border bg-surface p-6 shadow-[var(--shadow-sm)]"
          >
            <h2 className="text-base font-semibold text-fg">Appearance &amp; Workspace Preferences</h2>
            <p className="mt-1 text-xs text-fg-2">
              Theme persists in local browser storage; default sort order persists in your server workspace.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <p className="text-[12.5px] font-medium text-fg-3">
                  Interface Theme
                </p>
                <div className="mt-2 inline-flex rounded-xl border border-border bg-surface-2 p-1">
                  <button
                    type="button"
                    onClick={() => handleThemeSwitch("dark")}
                    aria-pressed={theme === "dark"}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                      theme === "dark" ? "bg-surface text-fg shadow-sm" : "text-fg-2 hover:text-fg"
                    }`}
                  >
                    <Moon className="h-3.5 w-3.5 text-cyan-text" aria-hidden />
                    Dark Obsidian
                  </button>
                  <button
                    type="button"
                    onClick={() => handleThemeSwitch("light")}
                    aria-pressed={theme === "light"}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                      theme === "light" ? "bg-surface text-fg shadow-sm" : "text-fg-2 hover:text-fg"
                    }`}
                  >
                    <Sun className="h-3.5 w-3.5 text-amber-500" aria-hidden />
                    Light Porcelain
                  </button>
                </div>
              </div>

              <div>
                <label className="block">
                  <span className="text-[12.5px] font-medium text-fg-3">
                    Default Retailer Sort
                  </span>
                  <select
                    aria-label="Default retailer sort"
                    value={workspace.workspace?.sort ?? "best"}
                    onChange={(e) =>
                      void workspace.patchWorkspace({
                        sort: e.target.value as "best" | "low" | "high",
                      })
                    }
                    className="mt-2 h-10 w-full rounded-xl border border-border bg-surface-2 px-3 text-xs font-semibold text-fg"
                  >
                    <option value="best">Best match</option>
                    <option value="low">Lowest recorded price first</option>
                    <option value="high">Highest recorded price first</option>
                  </select>
                </label>
              </div>
            </div>
          </div>
        </section>

        {/* RIGHT COLUMN: Workspace Telemetry + Provider/Integration Status */}
        <aside className="space-y-5 lg:col-span-5">
          {/* Synchronized Workspace Counts */}
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-[var(--shadow-sm)]">
            <h2 className="text-sm font-semibold text-fg">Synchronized Workspace State</h2>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <Link
                href="/vault"
                className="rounded-xl border border-border bg-surface-2/70 p-3 hover:border-cyan/60 transition"
              >
                <div className="flex items-center gap-1.5 text-xs text-fg-2">
                  <Heart className="h-3.5 w-3.5 text-accent-text" aria-hidden />
                  Saved Vault
                </div>
                <p className="mt-1 text-[20px] font-semibold tabular-nums text-fg">{library.saved.length}</p>
              </Link>
              <Link
                href="/compare"
                className="rounded-xl border border-border bg-surface-2/70 p-3 hover:border-cyan/60 transition"
              >
                <div className="flex items-center gap-1.5 text-xs text-fg-2">
                  <Scale className="h-3.5 w-3.5 text-cyan-text" aria-hidden />
                  Compare Pair
                </div>
                <p className="mt-1 text-[20px] font-semibold tabular-nums text-fg">{workspace.pair.length} / 2</p>
              </Link>
              <Link
                href="/studio"
                className="rounded-xl border border-border bg-surface-2/70 p-3 hover:border-cyan/60 transition"
              >
                <div className="flex items-center gap-1.5 text-xs text-fg-2">
                  <Layers className="h-3.5 w-3.5 text-violet-text" aria-hidden />
                  Saved Mixes
                </div>
                <p className="mt-1 text-[20px] font-semibold tabular-nums text-fg">{workspace.mixes.length}</p>
              </Link>
              <Link
                href="/studio"
                className="rounded-xl border border-border bg-surface-2/70 p-3 hover:border-cyan/60 transition"
              >
                <div className="flex items-center gap-1.5 text-xs text-fg-2">
                  <Cpu className="h-3.5 w-3.5 text-cyan-text" aria-hidden />
                  Analysis History
                </div>
                <p className="mt-1 text-[20px] font-semibold tabular-nums text-fg">{workspace.history.length}</p>
              </Link>
            </div>
          </div>

          {/* Transparent Integration & Provider Status (never fabricated) */}
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-[var(--shadow-sm)]">
            <h2 className="text-sm font-semibold text-fg">Active &amp; Unavailable Integrations</h2>
            <p className="mt-1 text-xs text-fg-3">
              Reported directly from <code className="font-mono">/api/v1/sources</code>. Paid or unconfigured providers remain disabled to preserve ₹0 local deployment.
            </p>

            <ul className="mt-4 space-y-2.5 text-xs">
              <li className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-2/60 px-3 py-2.5">
                <div>
                  <p className="font-semibold text-fg">On-Device MobileNet v1</p>
                  <p className="text-fg-3">Runs locally in browser · media never uploaded</p>
                </div>
                <span className="inline-flex items-center gap-1 font-mono text-success">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                  Active
                </span>
              </li>

              <li className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-2/60 px-3 py-2.5">
                <div>
                  <p className="font-semibold text-fg">Historical Retailer Snapshots</p>
                  <p className="text-fg-3">
                    {sources?.counts
                      ? Object.entries(sources.counts)
                          .map(([store, count]) => `${store}: ${count.toLocaleString()}`)
                          .join(" · ")
                      : "Amazon & Flipkart local dataset"}
                  </p>
                </div>
                {sources?.counts && Object.values(sources.counts).every((count) => count === 0) ? (
                  <span className="font-mono text-fg-3">Not loaded · demo products only</span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-mono text-success">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                    Active
                  </span>
                )}
              </li>

              <li className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-2/60 px-3 py-2.5">
                <div>
                  <p className="font-semibold text-fg">SerpApi Live Shopping</p>
                  <p className="text-fg-3">
                    {sources?.live
                      ? "Configured via AMOCART_SERPAPI_FREE_KEY"
                      : "Unavailable — no API key configured (free-only mode)"}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1 font-mono ${
                    sources?.live ? "text-success" : "text-fg-3"
                  }`}
                >
                  {sources?.live ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                      Active
                    </>
                  ) : (
                    <>
                      <XCircle className="h-3.5 w-3.5" aria-hidden />
                      Unavailable
                    </>
                  )}
                </span>
              </li>

              <li className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-2/60 px-3 py-2.5">
                <div>
                  <p className="font-semibold text-fg">Gemini Cloud Second-Opinion</p>
                  <p className="text-fg-3">
                    {sources?.cloud
                      ? "Configured via AMOCART_GEMINI_FREE_KEY"
                      : "Unavailable — no API key configured (free-only mode)"}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1 font-mono ${
                    sources?.cloud ? "text-success" : "text-fg-3"
                  }`}
                >
                  {sources?.cloud ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                      Active
                    </>
                  ) : (
                    <>
                      <XCircle className="h-3.5 w-3.5" aria-hidden />
                      Unavailable
                    </>
                  )}
                </span>
              </li>

              <li className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-2/60 px-3 py-2.5">
                <div>
                  <p className="font-semibold text-fg">OAuth / Email SSO</p>
                  <p className="text-fg-3">Unavailable — privacy-first local handle accounts only</p>
                </div>
                <span className="inline-flex items-center gap-1 font-mono text-fg-3">
                  <XCircle className="h-3.5 w-3.5" aria-hidden />
                  Unavailable
                </span>
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
