"use client";

import { useMemo, useState } from "react";
import { LivePackageGrid } from "@/components/ui/LivePackageGrid";
import type { TravelPackage } from "@/lib/types";

export function FilterableServicePrograms({ packages }: { packages: TravelPackage[] }) {
  const [section, setSection] = useState("all");
  const [duration, setDuration] = useState("all");
  const sections = useMemo(() => [...new Map(packages.filter((p) => p.sectionId && p.sectionName)
    .map((p) => [p.sectionId!, p.sectionName!])).entries()], [packages]);
  const durations = useMemo(() => [...new Set(packages.map((p) => p.durationDays).filter((n): n is number => Number.isInteger(n) && Number(n) > 0))].sort((a, b) => a - b), [packages]);
  const filtered = packages.filter((p) => (section === "all" || (section === "none" ? !p.sectionId : p.sectionId === section))
    && (duration === "all" || p.durationDays === Number(duration)));
  return <>
    <div className="program-filters" aria-label="تصفية البرامج">
      {sections.length > 0 && <label>القسم<select value={section} onChange={(e) => setSection(e.target.value)}>
        <option value="all">كل الأقسام</option>{sections.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        {packages.some((p) => !p.sectionId) && <option value="none">بدون قسم</option>}
      </select></label>}
      {durations.length > 0 && <label>المدة<select value={duration} onChange={(e) => setDuration(e.target.value)}>
        <option value="all">كل المدد</option>{durations.map((days) => <option key={days} value={days}>{days} {days === 1 ? "يوم" : "أيام"}</option>)}
      </select></label>}
      <span aria-live="polite">{filtered.length} برنامج</span>
    </div>
    {filtered.length ? <LivePackageGrid packages={filtered} /> : <p className="public-empty-state">لا توجد برامج تطابق الفلاتر المحددة.</p>}
  </>;
}
