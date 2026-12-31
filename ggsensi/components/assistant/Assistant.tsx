"use client";
import { useRef, useState } from "react";
import { Send, Trash2 } from "lucide-react";
import { z } from "zod";
import { localReply } from "@/lib/ai/localAssistant";
import { AiError, askGrok, useAi } from "@/lib/ai/useAi";
import type { Proposal } from "@/lib/engine/recommendationEngine";
import { applyAdjustments } from "@/lib/engine/sensitivityEngine";
import { useT } from "@/lib/i18n";
import { saveVersion } from "@/lib/storage/configs";
import { cell, useCell, useMounted } from "@/lib/storage/local";
import { settings } from "@/lib/storage/settings";
import { Consent } from "../results/FeedbackPanel";
import { ProposalView } from "../results/ProposalView";
import { useCurrentConfig } from "../results/Results";
import { Notice, PageTitle, cx } from "../ui";
import { Gege } from "./Gege";

const turn = z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(4000), source: z.enum(["grok", "local"]).optional() });
type Turn = z.infer<typeof turn>;
const chatCell = cell<Turn[]>("gg.chat", [], (r) => z.array(turn).max(60).parse(r));

/** `compact` is the version inside Gegê's panel, which brings its own title. */
export function Assistant({ compact }: { compact?: boolean }) {
  const { t, td, msg, locale } = useT();
  const mounted = useMounted(), turns = useCell(chatCell), { aiConsent } = useCell(settings);
  const { config } = useCurrentConfig();
  const ai = useAi();
  const [text, setText] = useState(""), [busy, setBusy] = useState(false), [proposal, setProposal] = useState<{ for: string; p: Proposal; text: string } | null>(null), [error, setError] = useState<string | null>(null), [applied, setApplied] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const grok = ai.ready && aiConsent === ai.provider;

  async function send(message: string) {
    if (!message.trim() || busy) return;
    const before = chatCell.get();
    const add = (x: Turn) => { chatCell.set([...chatCell.get(), x].slice(-60)); requestAnimationFrame(() => end.current?.scrollIntoView({ block: "end" })); };
    add({ role: "user", text: message }); setText(""); setError(null); setProposal(null); setApplied(false); setBusy(true);
    let p: Proposal | null = null, answered = false;
    if (grok) {
      try {
        const history = before.filter((x) => x.role === "user" || x.source === "grok").slice(-6).map((x) => ({ role: x.role, text: x.text.slice(0, 1500) }));
        const r = await askGrok("chat", { message, history, locale, state: config?.state ?? null });
        ai.setRemaining(r.remaining); p = r.result.proposal; answered = true;
        // A withheld reply is replaced by the engine's own words and labelled accordingly.
        if (r.result.reply) add({ role: "assistant", text: [r.result.reply, ...r.result.questions].join("\n"), source: "grok" });
        else add({ role: "assistant", text: t("ai.withheld"), source: "local" });
      } catch (e) { setError(e instanceof AiError ? e.message : "unavailable"); }
    }
    if (!answered) { const r = localReply(message, config?.state ?? null); p = r.proposal; add({ role: "assistant", text: r.messages.map(msg).join("\n"), source: "local" }); }
    if (p && config) setProposal({ for: config.id, p, text: message });
    setBusy(false);
  }
  const ex = ["ex.1", "ex.2", "ex.3"] as const;
  return (
    <div className={cx("mx-auto max-w-3xl", compact && "flex min-h-full flex-col")}>
      {!compact && <PageTitle title={t("nav.assistant")} sub={t("ai.sub")} />}
      <div className="mb-5 space-y-3">
        {ai.status === "loading" ? null : ai.status === "ready" ? <><Notice tone={grok ? "ok" : "info"}>{grok ? t("ai.on", { n: ai.remaining }) : t(ai.remaining ? "ai.needConsent" : "ai.err.daily_limit")}</Notice><Consent provider={ai.provider} /></>
          : <Notice tone="warn"><b>{t("ai.localActive")}</b><p>{td(`ai.err.${ai.status}`)}</p></Notice>}
        {!config && <Notice>{t("ai.noConfig")}</Notice>}
      </div>
      <div role="log" aria-live="polite" className="space-y-4">
        {mounted && turns.map((m, i) => <div key={i} className={cx("flex gap-3", m.role === "user" && "justify-end")}>{m.role === "assistant" && <Gege className="w-9 shrink-0 self-start" />}
          <div className={cx("max-w-[85%] whitespace-pre-line rounded-2xl px-4 py-3", m.role === "user" ? "rounded-br-sm bg-deep/60" : "rounded-tl-sm bg-card")}>{m.text}{m.source && <span className="mt-1.5 block text-sm text-mute">{t(m.source === "grok" ? "ai.srcGrok" : "ai.srcLocal")}</span>}</div></div>)}
        {busy && <p className="flex items-center gap-3 text-mute"><Gege act="think" className="w-9" />{t("ai.thinking")}</p>}
        {error && <Notice tone="warn">{td(`ai.err.${error}`)}</Notice>}
        {proposal && config?.id === proposal.for && <div className="space-y-3 pl-9"><ProposalView proposal={proposal.p} />{proposal.p.changes.length > 0 && <button type="button" className="btn btn-primary" onClick={async () => { await saveVersion(applyAdjustments(config.state, proposal.p.adjustments), config.name, config, proposal.text); setProposal(null); setApplied(true); }}>{t("fb.apply")}</button>}</div>}
        {applied && <Notice tone="ok">{t("ai.applied")}</Notice>}
      </div>
      {mounted && !turns.length && <div className="mt-4 flex flex-col items-start gap-2">{ex.map((k) => <button key={k} type="button" className="chip text-left" onClick={() => void send(t(k))}>{t(k)}</button>)}</div>}
      <form className={cx("flex gap-2", compact ? "sticky bottom-0 mt-auto bg-bg2 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-4" : "mt-5")} onSubmit={(e) => { e.preventDefault(); void send(text); }}>
        <input className="field flex-1" value={text} maxLength={600} onChange={(e) => setText(e.target.value)} aria-label={t("ai.message")} placeholder={t("ai.message")} />
        <button className="btn btn-primary" disabled={busy || !text.trim()} aria-label={t("ai.send")}><Send size={20} /></button>
      </form>
      {mounted && turns.length > 0 && <button type="button" className="mt-3 flex min-h-11 items-center gap-2 text-sm text-mute" onClick={() => { chatCell.set([]); setProposal(null); setError(null); }}><Trash2 size={16} aria-hidden />{t("ai.clear")}</button>}
      <div ref={end} className={compact ? "" : "h-24 lg:h-0"} />
    </div>
  );
}
