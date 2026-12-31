"use client";
import { ArrowRight } from "lucide-react";
import { getWeapon } from "@/data/weapons";
import type { Proposal } from "@/lib/engine/recommendationEngine";
import type { Conflict } from "@/lib/engine/sensitivityEngine";
import { useT } from "@/lib/i18n";
import { COMPONENTS } from "@/lib/validation/schemas";
import { Notice, cx } from "@/components/ui";

export function ConflictList({ conflicts }: { conflicts: Conflict[] }) {
  const { t, td } = useT();
  return <>{conflicts.map((c) => <Notice key={c.component} tone="warn"><p>{t("res.conflict", { component: td(`comp.${c.component}`) })}</p><p className="num">{c.options.map((o) => `${getWeapon(o.weapon).name}: ${o.value}`).join(" · ")}</p></Notice>)}</>;
}
export function ProposalView({ proposal }: { proposal: Proposal }) {
  const { t, td, msg } = useT();
  return (
    <div className="space-y-3">
      {proposal.changes.length ? <ul className="divide-y divide-line rounded-xl bg-bg2/80 px-4">
        {COMPONENTS.map((c) => { const same = proposal.before[c] === proposal.after[c]; return <li key={c} className={cx("flex items-center justify-between py-2.5", same && "text-mute")}><span>{td(`comp.${c}`)}</span><span className="num flex items-center gap-2 font-semibold">{proposal.before[c]}<ArrowRight size={15} aria-label="→" /><span className={same ? "" : "text-glow"}>{proposal.after[c]}</span></span></li>; })}
      </ul> : <Notice>{t("fb.noChange")}</Notice>}
      {proposal.notices.map((n) => <Notice key={n.key} tone={proposal.needsData ? "warn" : "info"}>{msg(n)}</Notice>)}
      <ConflictList conflicts={proposal.conflicts} />
    </div>
  );
}
