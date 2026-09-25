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

interface Role {
  key: string;
  classLabel: string;
  period: "pagi" | "siang";
  materials: Material[];
}

const toMinutes = (t: string) => {
  const [h = 0, m = 0] = t.split(/[.:]/).map(Number);
  return h * 60 + m;
};

const overlaps = (a: Material, b: Material) =>
  toMinutes(a.start_time) < toMinutes(b.end_time) && toMinutes(b.start_time) < toMinutes(a.end_time);

/**
 * Materi utama yang tidak boleh dipegang trainer yang sama dalam satu hari.
 * K3 Umum (pagi) bentrok dengan Alat Berat / Ketinggian+Environmental (siang).
 */
const HEAVY_ROLES = ["k3", "alat_berat", "ketinggian_env"];

const isIncompatible = (roleA: string, roleB: string) =>
  roleA !== roleB && HEAVY_ROLES.includes(roleA) && HEAVY_ROLES.includes(roleB);

export function addDays(dateStr: string, n: number) {
  const d = new Date(dateStr + "T00:00:00");
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

function buildRoles(materials: Material[], classCount: number): Role[] {
  const act = materials.filter((m) => (m as { is_active?: boolean }).is_active !== false);
  const pagi = act.filter((m) => m.period === "pagi");
  const siang = act.filter((m) => m.period === "siang");
  const inClass = (list: Material[], k: string, cls: string) =>
    list.filter((m) => m.role_key === k && (classCount === 1 || !m.class_scope || m.class_scope === cls));
  const classes = classCount === 2 ? ["A", "B"] : ["A"];
  const roles: Role[] = [];

  // Siang roles: each class gets its own afternoon track (or all tracks in single-class mode)
  const siangKeys = [...new Set(siang.map((m) => m.role_key))];
  for (const cls of classes) {
    for (const k of siangKeys) {
      const ms = inClass(siang, k, cls);
      if (ms.length) roles.push({ key: k, classLabel: cls, period: "siang", materials: ms });
    }
  }
  // Pagi roles: every class gets the same materials
  const pagiKeys = [...new Set(pagi.map((m) => m.role_key))];
  for (const cls of classes) {
    for (const k of pagiKeys) {
      const ms = inClass(pagi, k, cls);
      if (ms.length) roles.push({ key: k, classLabel: cls, period: "pagi", materials: ms });
    }
  }
  return roles;
}

/**
 * Deterministic round-robin rotation:
 * - trainer order shifts by one position each day
 * - afternoon roles are assigned first, then those trainers are prioritised for a morning role
 * - candidates are ranked by total load, then by "did not teach this material yesterday", then rotation order
 * - time conflicts within the same day are never allowed
 */
export const HSE_NAME = "HSE Compliance";
export const isHse = (t: { name: string }) => t.name.trim().toLowerCase() === HSE_NAME.toLowerCase();
export const WEEKDAYS = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

/** Build the list of training dates, skipping weekdays not selected (0 = Minggu). */
export function buildTrainingDates(startDate: string, days: number, weekdays: number[]) {
  const out: string[] = [];
  if (!weekdays.length) return out;
  let i = 0;
  while (out.length < days && i < 400) {
    const d = addDays(startDate, i++);
    if (weekdays.includes(new Date(d + "T00:00:00").getDay())) out.push(d);
  }
  return out;
}

export interface HistoryRow {
  session_date: string;
  trainer_id: string | null;
  role_key: string;
}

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
  const roles = buildRoles(opts.materials, opts.classCount);
  const load = new Map<string, number>();
  const lastRole = new Map<string, string>();
  const heavyCount = new Map<string, Map<string, number>>();
  const dates = buildTrainingDates(opts.startDate, opts.days, opts.weekdays ?? [0, 1, 2, 3, 4, 5, 6]);

  // Seed from previous schedules' history (sorted by date asc)
  const hist = [...(opts.history ?? [])].sort((a, b) => a.session_date.localeCompare(b.session_date));
  const lastDate = new Map<string, string>();
  for (const h of hist) {
    if (!h.trainer_id) continue;
    load.set(h.trainer_id, (load.get(h.trainer_id) ?? 0) + 1);
    if (lastDate.get(h.trainer_id) !== h.session_date) {
      lastDate.set(h.trainer_id, h.session_date);
      lastRole.set(h.trainer_id, h.role_key);
    } else if (HEAVY_ROLES.includes(h.role_key)) {
      lastRole.set(h.trainer_id, h.role_key);
    }
    if (HEAVY_ROLES.includes(h.role_key)) {
      const m = heavyCount.get(h.trainer_id) ?? new Map();
      m.set(h.role_key, (m.get(h.role_key) ?? 0) + 1);
      heavyCount.set(h.trainer_id, m);
    }
  }
  // Per-trainer set of all roles held on their last training day
  const lastRoles = new Map<string, Set<string>>();
  for (const h of hist) {
    if (h.trainer_id && lastDate.get(h.trainer_id) === h.session_date) {
      const s = lastRoles.get(h.trainer_id) ?? new Set();
      s.add(h.role_key);
      lastRoles.set(h.trainer_id, s);
    }
  }
  const out: GeneratedSession[] = [];
  let sort = 0;
  const rotationOffset = hist.length ? new Set(hist.map((h) => h.session_date)).size : 0;

  for (let day = 0; day < dates.length; day++) {
    const date = dates[day]!;
    const isSunday = new Date(date + "T00:00:00").getDay() === 0;
    const n = active.length;
    const rotated: Trainer[] = n ? active.map((_, i) => active[(i + day + rotationOffset) % n]!) : [];
    const busy = new Map<string, Material[]>();
    const siangTrainers = new Set<string>();
    const pagiTrainers = new Set<string>();
    const rolesToday = new Map<string, number>();
    const todayRoles = new Map<string, string[]>();
    const classOf = new Map<string, string>();

    const repeated = (id: string, key: string) => (lastRoles.get(id)?.has(key) ? 1 : 0);
    const heavy = (id: string, key: string) =>
      HEAVY_ROLES.includes(key) ? heavyCount.get(id)?.get(key) ?? 0 : 0;

    const pick = (role: Role) => {
      const candidates = rotated
        .map((t, idx) => ({ t, idx }))
        .filter(({ t }) => {
          const b = busy.get(t.id) ?? [];
          return !role.materials.some((m) => b.some((x) => overlaps(x, m)));
        })
        .filter(({ t }) => {
          // Trainer tetap di satu jalur kelas selama satu hari
          const cls = classOf.get(t.id);
          if (cls && cls !== role.classLabel) return false;
          const rs = todayRoles.get(t.id) ?? [];
          if (rs.includes(role.key)) return false;
          return !rs.some((r) => isIncompatible(r, role.key));
        })
        .sort((a, b) => {
          // 1. Hindari materi yang sama dengan hari training sebelumnya (histori)
          const ya = repeated(a.t.id, role.key);
          const yb = repeated(b.t.id, role.key);
          if (ya !== yb) return ya - yb;
          if (role.period === "pagi") {
            const sa = siangTrainers.has(a.t.id) && !pagiTrainers.has(a.t.id) ? 0 : 1;
            const sb = siangTrainers.has(b.t.id) && !pagiTrainers.has(b.t.id) ? 0 : 1;
            if (sa !== sb) return sa - sb;
          }
          const ra = rolesToday.get(a.t.id) ?? 0;
          const rb = rolesToday.get(b.t.id) ?? 0;
          if (ra !== rb) return ra - rb;
          // 2. Hindari materi berat yang sama terus-menerus
          const ha = heavy(a.t.id, role.key);
          const hb = heavy(b.t.id, role.key);
          if (ha !== hb) return ha - hb;
          // 3. Seimbangkan jumlah sesi
          const la = load.get(a.t.id) ?? 0;
          const lb = load.get(b.t.id) ?? 0;
          if (la !== lb) return la - lb;
          // 4. Round robin
          return a.idx - b.idx;
        });
      return candidates[0]?.t ?? null;
    };

    // Minggu siang → HSE Compliance mengisi satu sesi siang (Alat Berat atau Ketinggian)
    let hseRole: Role | null = null;
    if (isSunday && hse) {
      const siangRoles = roles.filter((r) => r.period === "siang");
      hseRole =
        siangRoles.find((r) => !(lastRoles.get(hse.id)?.has(r.key))) ?? siangRoles[0] ?? null;
    }

    const todayAssign = new Map<string, Set<string>>();
    for (const role of roles) {
      const t = role === hseRole ? hse : pick(role);
      if (t) {
        load.set(t.id, (load.get(t.id) ?? 0) + role.materials.length);
        const set = todayAssign.get(t.id) ?? new Set<string>();
        set.add(role.key);
        todayAssign.set(t.id, set);
        if (HEAVY_ROLES.includes(role.key)) {
          const m = heavyCount.get(t.id) ?? new Map<string, number>();
          m.set(role.key, (m.get(role.key) ?? 0) + 1);
          heavyCount.set(t.id, m);
        }
        if (t !== hse) {
          busy.set(t.id, [...(busy.get(t.id) ?? []), ...role.materials]);
          classOf.set(t.id, role.classLabel);
          if (role.period === "siang") siangTrainers.add(t.id);
          else pagiTrainers.add(t.id);
          rolesToday.set(t.id, (rolesToday.get(t.id) ?? 0) + 1);
          todayRoles.set(t.id, [...(todayRoles.get(t.id) ?? []), role.key]);
        }
      }
      for (const m of role.materials) {
        out.push({
          day_index: day,
          session_date: date,
          class_label: role.classLabel,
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
    todayAssign.forEach((v, k) => lastRoles.set(k, v));
  }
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
