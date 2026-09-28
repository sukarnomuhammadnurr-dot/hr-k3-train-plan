import type { Material, Trainer } from "./types";

export interface GeneratedSession {
  day_index: number;
  session_date: string;
  class_label: string;
  material_name: string;
  period: string;
  start_time: string;
  end_time: string;
  role_key: string;
  sort_order: number;
  trainer_id: string | null;
  trainer_name: string | null;
}

/**
 * A unit is a block of materials that one trainer teaches together.
 * - siang: heavy afternoon track (Alat Berat, or Ketinggian & Pengelasan + Environmental)
 * - sr: Safety Riding — paired with the afternoon trainer of the same class
 * - k3: K3 Umum + Perilaku Safety — always the same trainer, never an afternoon-heavy trainer
 * - flex: Post Test, Pembagian Makan Siang and any other material — spread to give every active trainer a session
 */
type Kind = "siang" | "sr" | "k3" | "flex";
interface Unit {
  key: string;
  kind: Kind;
  classLabel: string;
  materials: Material[];
}

const toMinutes = (t: string) => {
  const [h = 0, m = 0] = t.split(/[.:]/).map(Number);
  return h * 60 + m;
};
const overlaps = (a: Material, b: Material) =>
  toMinutes(a.start_time) < toMinutes(b.end_time) && toMinutes(b.start_time) < toMinutes(a.end_time);

const HEAVY_SIANG = ["alat_berat", "ketinggian_env"];
const isSR = (m: { name: string }) => /safety\s*riding/i.test(m.name);
const isK3Group = (m: { role_key: string; name: string }) =>
  m.role_key === "k3" || m.role_key === "perilaku" || /k3\s*umum|perilaku/i.test(m.name);

export const HSE_NAME = "HSE Compliance";
export const isHse = (t: { name: string }) => t.name.trim().toLowerCase() === HSE_NAME.toLowerCase();
export const WEEKDAYS = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

/** Pure calendar arithmetic in UTC so the chosen date never shifts with the device time zone. */
export function addDays(dateStr: string, n: number) {
  const d = new Date(dateStr + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const weekdayOf = (dateStr: string) => new Date(dateStr + "T00:00:00Z").getUTCDay();

/** Build the list of training dates, skipping weekdays not selected (0 = Minggu). */
export function buildTrainingDates(startDate: string, days: number, weekdays: number[]) {
  const out: string[] = [];
  if (!weekdays.length || !startDate) return out;
  let i = 0;
  while (out.length < days && i < 400) {
    const d = addDays(startDate, i++);
    if (weekdays.includes(weekdayOf(d))) out.push(d);
  }
  return out;
}

function buildUnits(materials: Material[], classCount: number): Unit[] {
  const act = materials.filter((m) => (m as { is_active?: boolean }).is_active !== false);
  const classes = classCount === 2 ? ["A", "B"] : ["A"];
  const units: Unit[] = [];
  for (const cls of classes) {
    const inCls = act.filter((m) => classCount === 1 || !m.class_scope || m.class_scope === cls);
    const siang = inCls.filter((m) => m.period === "siang");
    const pagi = inCls.filter((m) => m.period === "pagi");
    for (const k of [...new Set(siang.map((m) => m.role_key))]) {
      const ms = siang.filter((m) => m.role_key === k);
      units.push({ key: k, kind: HEAVY_SIANG.includes(k) ? "siang" : "flex", classLabel: cls, materials: ms });
    }
    for (const m of pagi.filter(isSR)) units.push({ key: m.role_key, kind: "sr", classLabel: cls, materials: [m] });
    const k3 = pagi.filter((m) => !isSR(m) && isK3Group(m));
    if (k3.length) units.push({ key: "k3", kind: "k3", classLabel: cls, materials: k3 });
    for (const m of pagi.filter((m) => !isSR(m) && !isK3Group(m)))
      units.push({ key: m.role_key, kind: "flex", classLabel: cls, materials: [m] });
  }
  return units;
}

export interface HistoryRow {
  session_date: string;
  trainer_id: string | null;
  role_key: string;
}

const histKey = (roleKey: string, name?: string) =>
  roleKey === "perilaku" || roleKey === "k3" || (name && /k3\s*umum|perilaku/i.test(name)) ? "k3" : roleKey;

export function generateSchedule(opts: {
  startDate: string;
  days: number;
  classCount: number;
  trainers: Trainer[];
  materials: Material[];
  weekdays?: number[];
  history?: HistoryRow[];
}): GeneratedSession[] {
  const allActive = opts.trainers.filter((t) => t.status === "Aktif");
  const active = allActive.filter((t) => !isHse(t));
  const hse = allActive.find(isHse) ?? null;
  const units = buildUnits(opts.materials, opts.classCount);
  const dates = buildTrainingDates(opts.startDate, opts.days, opts.weekdays ?? [0, 1, 2, 3, 4, 5, 6]);

  const load = new Map<string, number>();
  const heavyCount = new Map<string, Map<string, number>>();
  const lastDate = new Map<string, string>();
  const lastKeys = new Map<string, Set<string>>();
  const hist = [...(opts.history ?? [])].sort((a, b) => a.session_date.localeCompare(b.session_date));
  for (const h of hist) {
    if (!h.trainer_id) continue;
    load.set(h.trainer_id, (load.get(h.trainer_id) ?? 0) + 1);
    if (lastDate.get(h.trainer_id) !== h.session_date) {
      lastDate.set(h.trainer_id, h.session_date);
      lastKeys.set(h.trainer_id, new Set());
    }
    lastKeys.get(h.trainer_id)!.add(histKey(h.role_key));
    if (HEAVY_SIANG.includes(h.role_key) || h.role_key === "k3") {
      const m = heavyCount.get(h.trainer_id) ?? new Map<string, number>();
      m.set(h.role_key, (m.get(h.role_key) ?? 0) + 1);
      heavyCount.set(h.trainer_id, m);
    }
  }
  const rotationOffset = new Set(hist.map((h) => h.session_date)).size;
  const out: GeneratedSession[] = [];
  let sort = 0;

  dates.forEach((date, day) => {
    const isSunday = weekdayOf(date) === 0;
    const n = active.length;
    const rotated = n ? active.map((_, i) => active[(i + day + rotationOffset) % n]!) : [];
    const busy = new Map<string, Material[]>();
    const classOf = new Map<string, string>();
    const kinds = new Map<string, Unit[]>();
    const assigned = new Map<Unit, Trainer | null>();

    const canTake = (t: Trainer, u: Unit) => {
      const b = busy.get(t.id) ?? [];
      if (u.materials.some((m) => b.some((x) => overlaps(x, m)))) return false;
      const cls = classOf.get(t.id);
      if (cls && cls !== u.classLabel) return false;
      const mine = kinds.get(t.id) ?? [];
      const hasHeavy = mine.some((x) => x.kind === "siang");
      const hasK3 = mine.some((x) => x.kind === "k3");
      if (u.kind === "k3" && hasHeavy) return false;
      if (u.kind === "siang" && (hasK3 || hasHeavy)) return false;
      return true;
    };
    const repeated = (id: string, u: Unit) => (lastKeys.get(id)?.has(histKey(u.key, u.materials[0]?.name)) ? 1 : 0);
    const heavy = (id: string, u: Unit) => (u.kind === "siang" || u.kind === "k3" ? heavyCount.get(id)?.get(u.key) ?? 0 : 0);

    const pick = (u: Unit, pool: Trainer[], preferUnused = false) => {
      const c = pool
        .map((t) => ({ t, idx: rotated.indexOf(t) }))
        .filter(({ t }) => canTake(t, u))
        .sort((a, b) => {
          if (preferUnused) {
            const ua = (kinds.get(a.t.id)?.length ?? 0) === 0 ? 0 : 1;
            const ub = (kinds.get(b.t.id)?.length ?? 0) === 0 ? 0 : 1;
            if (ua !== ub) return ua - ub;
          }
          const ra = repeated(a.t.id, u), rb = repeated(b.t.id, u);
          if (ra !== rb) return ra - rb;
          const ka = kinds.get(a.t.id)?.length ?? 0, kb = kinds.get(b.t.id)?.length ?? 0;
          if (ka !== kb) return ka - kb;
          const ha = heavy(a.t.id, u), hb = heavy(b.t.id, u);
          if (ha !== hb) return ha - hb;
          const la = load.get(a.t.id) ?? 0, lb = load.get(b.t.id) ?? 0;
          if (la !== lb) return la - lb;
          return a.idx - b.idx;
        });
      return c[0]?.t ?? null;
    };
    const commit = (u: Unit, t: Trainer | null) => {
      assigned.set(u, t);
      if (!t) return;
      load.set(t.id, (load.get(t.id) ?? 0) + u.materials.length);
      if (u.kind === "siang" || u.kind === "k3") {
        const m = heavyCount.get(t.id) ?? new Map<string, number>();
        m.set(u.key, (m.get(u.key) ?? 0) + 1);
        heavyCount.set(t.id, m);
      }
      if (t === hse) return;
      busy.set(t.id, [...(busy.get(t.id) ?? []), ...u.materials]);
      classOf.set(t.id, u.classLabel);
      kinds.set(t.id, [...(kinds.get(t.id) ?? []), u]);
    };

    // 1. Afternoon tracks first (Minggu: HSE Compliance takes one of them)
    const siangUnits = units.filter((u) => u.kind === "siang");
    let hseUnit: Unit | null = null;
    if (isSunday && hse && siangUnits.length) {
      hseUnit = siangUnits.find((u) => !lastKeys.get(hse.id)?.has(u.key)) ?? siangUnits[0]!;
      commit(hseUnit, hse);
    }
    for (const u of siangUnits) if (u !== hseUnit) commit(u, pick(u, rotated));

    // 2. Safety Riding goes to an afternoon trainer of the same class
    for (const u of units.filter((x) => x.kind === "sr")) {
      const partners = rotated.filter(
        (t) => (kinds.get(t.id) ?? []).some((x) => x.kind === "siang" && x.classLabel === u.classLabel) &&
          !(kinds.get(t.id) ?? []).some((x) => x.kind === "sr"),
      );
      commit(u, pick(u, partners) ?? pick(u, rotated, true));
    }
    // 3. K3 Umum + Perilaku (never an afternoon-heavy trainer)
    for (const u of units.filter((x) => x.kind === "k3")) commit(u, pick(u, rotated, true));
    // 4. Remaining materials: give every unused active trainer a session first
    const flex = units
      .filter((x) => x.kind === "flex")
      .sort((a, b) => toMinutes(a.materials[0]!.start_time) - toMinutes(b.materials[0]!.start_time));
    for (const u of flex) commit(u, pick(u, rotated, true));

    for (const u of units) {
      const t = assigned.get(u) ?? null;
      for (const m of u.materials) {
        out.push({
          day_index: day,
          session_date: date,
          class_label: u.classLabel,
          material_name: m.name,
          period: m.period,
          start_time: m.start_time,
          end_time: m.end_time,
          role_key: m.role_key,
          sort_order: sort++,
          trainer_id: t?.id ?? null,
          trainer_name: t?.name ?? null,
        });
      }
    }
    // Update "last training day" per trainer for the next day
    kinds.forEach((us, id) => lastKeys.set(id, new Set(us.map((u) => histKey(u.key, u.materials[0]?.name)))));
    if (hseUnit && hse) lastKeys.set(hse.id, new Set([hseUnit.key]));
  });

  return out
    .sort(
      (a, b) =>
        a.day_index - b.day_index ||
        a.class_label.localeCompare(b.class_label) ||
        toMinutes(a.start_time) - toMinutes(b.start_time) ||
        a.sort_order - b.sort_order,
    )
    .map((s, i) => ({ ...s, sort_order: i }));
}

export interface CheckItem {
  label: string;
  ok: boolean;
  detail?: string | undefined;
}

/** Validation checklist shown before a generated schedule is saved. */
export function validateSchedule(
  sessions: GeneratedSession[],
  opts: { trainers: Trainer[]; dates: string[]; classCount: number; materials: Material[] },
): CheckItem[] {
  const active = opts.trainers.filter((t) => t.status === "Aktif" && !isHse(t));
  const hse = opts.trainers.find(isHse);
  const byDay = new Map<string, GeneratedSession[]>();
  for (const s of sessions) byDay.set(s.session_date, [...(byDay.get(s.session_date) ?? []), s]);
  const units = buildUnits(opts.materials, opts.classCount);
  const capacity = units.length;

  // 1. Semua trainer aktif masuk
  const missing = new Set<string>();
  byDay.forEach((list) => {
    const ids = new Set(list.map((s) => s.trainer_id));
    for (const t of active) if (!ids.has(t.id)) missing.add(t.name);
  });
  const allIn: CheckItem =
    missing.size === 0
      ? { label: "Semua trainer aktif sudah masuk", ok: true }
      : capacity < active.length
        ? { label: "Semua trainer aktif sudah masuk", ok: true, detail: `Slot materi per hari (${capacity}) lebih sedikit dari trainer aktif (${active.length}); trainer bergantian per hari.` }
        : { label: "Semua trainer aktif sudah masuk", ok: false, detail: `Belum masuk: ${[...missing].join(", ")}` };

  // 2. Bentrok
  const clashes: string[] = [];
  byDay.forEach((list, date) => {
    const per = new Map<string, GeneratedSession[]>();
    for (const s of list) if (s.trainer_id) per.set(s.trainer_id, [...(per.get(s.trainer_id) ?? []), s]);
    per.forEach((ss) => {
      for (let i = 0; i < ss.length; i++)
        for (let j = i + 1; j < ss.length; j++) {
          const a = ss[i]!, b = ss[j]!;
          if (toMinutes(a.start_time) < toMinutes(b.end_time) && toMinutes(b.start_time) < toMinutes(a.end_time))
            clashes.push(`${a.trainer_name} (${date} ${a.start_time})`);
        }
    });
  });

  // 3. Materi terlarang & 5. pairing
  const forbidden: string[] = [];
  const pairing: string[] = [];
  byDay.forEach((list, date) => {
    const per = new Map<string, GeneratedSession[]>();
    for (const s of list) if (s.trainer_id) per.set(s.trainer_id, [...(per.get(s.trainer_id) ?? []), s]);
    per.forEach((ss) => {
      const k3 = ss.some((s) => /k3\s*umum/i.test(s.material_name));
      const heavy = ss.some((s) => HEAVY_SIANG.includes(s.role_key));
      if (k3 && heavy) forbidden.push(`${ss[0]!.trainer_name} mendapat K3 Umum + materi siang berat (${date})`);
      if (ss.some((s) => s.role_key === "alat_berat") && ss.some((s) => /environmental/i.test(s.material_name)))
        forbidden.push(`${ss[0]!.trainer_name} mendapat Alat Berat + Environmental (${date})`);
      if (hse && ss[0]!.trainer_id === hse.id && (weekdayOf(date) !== 0 || ss.some((s) => s.period !== "siang")))
        forbidden.push(`HSE Compliance di luar sesi siang hari Minggu (${date})`);
    });
    const classes = [...new Set(list.map((s) => s.class_label))];
    for (const c of classes) {
      const cl = list.filter((s) => s.class_label === c);
      const env = cl.filter((s) => s.role_key === "ketinggian_env");
      if (new Set(env.map((s) => s.trainer_id)).size > 1) pairing.push(`Ketinggian & Environmental beda trainer (Kelas ${c}, ${date})`);
      const k3p = cl.filter((s) => isK3Group({ role_key: s.role_key, name: s.material_name }));
      if (new Set(k3p.map((s) => s.trainer_id)).size > 1) pairing.push(`K3 Umum & Perilaku beda trainer (Kelas ${c}, ${date})`);
      const sr = cl.find((s) => isSR({ name: s.material_name }));
      const siangIds = new Set(cl.filter((s) => HEAVY_SIANG.includes(s.role_key)).map((s) => s.trainer_id));
      const hseInClass = hse && siangIds.has(hse.id);
      if (sr && !hseInClass && !siangIds.has(sr.trainer_id)) pairing.push(`Safety Riding tidak dipasangkan dengan trainer siang (Kelas ${c}, ${date})`);
    }
  });

  // 4. Tanggal
  const got = [...byDay.keys()].sort();
  const datesOk = got.length === opts.dates.length && got.every((d, i) => d === opts.dates[i]);
  const empty = sessions.filter((s) => !s.trainer_id).length;

  return [
    allIn,
    { label: "Tidak ada trainer double jadwal bentrok", ok: clashes.length === 0, detail: clashes.slice(0, 3).join("; ") || undefined },
    { label: "Tidak ada trainer mendapatkan materi yang dilarang", ok: forbidden.length === 0, detail: forbidden.slice(0, 3).join("; ") || undefined },
    { label: "Tanggal sesuai pilihan user", ok: datesOk && opts.dates.length > 0 },
    { label: "Aturan pairing materi terpenuhi", ok: pairing.length === 0, detail: pairing.slice(0, 3).join("; ") || undefined },
    { label: "Semua sesi memiliki pemateri", ok: empty === 0, detail: empty ? `${empty} sesi belum ada pemateri (trainer aktif kurang)` : undefined },
  ];
}
