import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { api, imageUrl, SESSION, STATUS } from "../api.js";
import Ic from "./staffIcons.jsx";
import "./adminbookings.css";

// Staff "รายการจอง" tab: table view, week calendar, slide-over detail panel.
// UI only — uses the existing APIs: GET /admin/bookings (all, filtered on the page), GET /admin/config (seat capacity),
// GET /admin/bookings/{id}, POST /admin/bookings/{id}/confirm (slip + HN), GET /admin/bookings/{id}/slip.

const PAGE_SIZE = 20;
const STATUSES = [
  ["pending_staff", "รอเจ้าหน้าที่", "pending"],
  ["confirmed", "ยืนยันแล้ว", "confirmed"],
  ["canceled", "ยกเลิก", "canceled"],
  ["", "ทั้งหมด", "bookings"],
];
const EMPTY = {
  pending_staff: [
    "ไม่มีการจองที่รอยืนยัน",
    'เมื่อมีผู้ป่วยจองผ่าน LINE รายการใหม่จะขึ้นที่แท็บ "รอเจ้าหน้าที่" นี้',
  ],
  confirmed: [
    "ยังไม่มีรายการที่ยืนยันแล้ว",
    "รายการที่ยืนยันและส่งใบนัดแล้วจะขึ้นที่นี่",
  ],
  canceled: ["ยังไม่มีรายการที่ยกเลิก", "รายการที่ผู้ป่วยยกเลิกจะขึ้นที่นี่"],
  "": ["ยังไม่มีการจอง", "การจองที่เข้ามาทาง LINE จะขึ้นที่นี่"],
};

// ---------- date helpers ----------
const pad = (n) => String(n).padStart(2, "0");
const isoOf = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (iso) => new Date(iso + "T00:00:00");
const addDays = (iso, n) => {
  const d = parse(iso);
  d.setDate(d.getDate() + n);
  return isoOf(d);
};
const mondayOf = (iso) => {
  const d = parse(iso);
  return addDays(iso, -((d.getDay() + 6) % 7));
};
const todayIso = () => isoOf(new Date());
const fmt = (iso, o) => parse(iso).toLocaleDateString("th-TH", o);
const shortDay = (iso) =>
  fmt(iso, { weekday: "short", day: "numeric", month: "short" });
const weekLabel = (mon) => {
  const sun = addDays(mon, 6);
  const a = parse(mon),
    b = parse(sun);
  const y = b
    .toLocaleDateString("th-TH", { year: "numeric" })
    .replace("พ.ศ. ", "");
  return a.getMonth() === b.getMonth()
    ? `${a.getDate()} – ${b.getDate()} ${fmt(sun, { month: "short" })} ${y}`
    : `${a.getDate()} ${fmt(mon, { month: "short" })} – ${b.getDate()} ${fmt(sun, { month: "short" })} ${y}`;
};
const stamp = (s) => {
  if (!s) return "";
  const [d, t = ""] = s.split("T");
  return `${fmt(d, { day: "numeric", month: "short" })} ${t.slice(0, 5)}`;
};

// ---------- people helpers ----------
const LEAD = /^[เแโใไ]/;
const firstLetter = (w) => (w.length > 1 && LEAD.test(w) ? w[1] : w[0]) || "";
function initials(name) {
  const n = (name || "").trim();
  if (!n) return "?";
  if (/^HN\b/.test(n)) return "HN";
  const parts = n.split(/\s+/);
  return (
    firstLetter(parts[0]) + (parts[1] ? firstLetter(parts[1]) : "")
  ).toUpperCase();
}
const phoneText = (p) =>
  p && /^\d{10}$/.test(p)
    ? `${p.slice(0, 3)}-${p.slice(3, 6)}-${p.slice(6)}`
    : p || "-";
const idText = (p) =>
  p.hn
    ? `HN ${p.hn}`
    : p.identity_method === "hn"
      ? "ยืนยันด้วย HN"
      : "ยืนยันด้วยบัตรประชาชน";

// ---------- seats (capacity from config, used = bookings that are not canceled) ----------
function seatInfo(config, all, iso, session) {
  if (!config) return null;
  const dow = parse(iso).getDay();
  const ov = (config.overrides || []).find((o) => o.date === iso);
  if (
    dow === 0 ||
    dow === 6 ||
    (config.holidays || []).includes(iso) ||
    (ov && ov.closed)
  )
    return { closed: true };
  const s = config.sessions.find((x) => x.name === session);
  if (!s) return { closed: true };
  const k = session === "AM" ? "am_capacity" : "pm_capacity";
  const capacity = ov && ov[k] != null ? ov[k] : s.capacity;
  const used = all.filter(
    (r) => r.date === iso && r.session === session && r.status !== "canceled",
  ).length;
  return { capacity, used, free: Math.max(0, capacity - used), start: s.start };
}
const barTone = (si) => (si.free === 0 ? "full" : si.free <= 3 ? "low" : "ok");

// Booked without a package (2026-12-19): staff pick the package on the day.
const NO_PKG = "ไม่ได้เลือกแพ็กเกจ";
const pkgText = (r) => (r.without_package ? NO_PKG : "-");

export default function AdminBookings({
  initialStatus = "pending_staff",
  initialOpen = null,
}) {
  const [all, setAll] = useState(null);
  const [config, setConfig] = useState(null);
  const [error, setError] = useState("");
  const [view, setView] = useState("table");
  const [status, setStatus] = useState(initialStatus);
  const [query, setQuery] = useState("");
  const [q, setQ] = useState(""); // debounced query
  const [week, setWeek] = useState(null); // monday ISO, null = every week (table only)
  const [day, setDay] = useState(null); // from "+ อีก N รายการ" in the calendar
  const [period, setPeriod] = useState("");
  const [pkg, setPkg] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(initialOpen);
  const returnFocus = useRef(null);

  const load = useCallback(async () => {
    try {
      const [rows, cfg] = await Promise.all([
        api("/admin/bookings"),
        api("/admin/config").catch(() => null),
      ]);
      setAll(rows);
      setConfig(cfg);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    const t = setTimeout(() => setQ(query.trim().toLowerCase()), 300);
    return () => clearTimeout(t);
  }, [query]);
  useEffect(() => {
    setPage(1);
  }, [status, q, week, day, period, pkg]);

  const thisWeek = mondayOf(todayIso());
  const calWeek = week || thisWeek;
  const packages = useMemo(
    () => [...new Set((all || []).flatMap((r) => r.packages))].sort(),
    [all],
  );
  const anyNoPkg = (all || []).some((r) => r.without_package);

  // every filter except status → used for chip counts; then status → table rows
  const base = useMemo(
    () =>
      (all || []).filter((r) => {
        if (week && (r.date < week || r.date > addDays(week, 6))) return false;
        if (day && r.date !== day) return false;
        if (period && r.session !== period) return false;
        if (pkg === NO_PKG ? !r.without_package : pkg && !r.packages.includes(pkg))
          return false;
        if (q) {
          const hay = [
            r.patient.display_name,
            r.patient.full_name,
            r.patient.phone,
            r.patient.hn,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          if (
            !hay.includes(q) &&
            !hay.replace(/-/g, "").includes(q.replace(/-/g, ""))
          )
            return false;
        }
        return true;
      }),
    [all, week, day, period, pkg, q],
  );
  const counts = useMemo(() => {
    const c = { "": base.length };
    base.forEach((r) => {
      c[r.status] = (c[r.status] || 0) + 1;
    });
    return c;
  }, [base]);
  const rows = useMemo(() => {
    const order = { pending_staff: 0, confirmed: 1, canceled: 2 };
    return base
      .filter((r) => !status || r.status === status)
      .sort(
        (a, b) =>
          a.date.localeCompare(b.date) ||
          order[a.status] - order[b.status] ||
          a.session.localeCompare(b.session) ||
          a.created_at.localeCompare(b.created_at),
      );
  }, [base, status]);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const shown = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function openRow(id, el) {
    returnFocus.current = el || document.activeElement;
    setOpen(id);
  }
  function closePanel() {
    setOpen(null);
    const el = returnFocus.current;
    if (el && el.isConnected) setTimeout(() => el.focus(), 0);
  }
  function seeMore(iso, session) {
    setView("table");
    setStatus("");
    setWeek(mondayOf(iso));
    setDay(iso);
    setPeriod(session);
  }

  return (
    <div className="ab">
      <div className="ab-head">
        <div>
          <h1>รายการจอง</h1>
          <p className="ab-sub">
            ตรวจการจองแพ็กเกจตรวจสุขภาพที่เข้ามาทาง LINE แล้วทำนัดลง MEDHIS
            และส่งใบนัด
          </p>
        </div>
        <div className="ab-switch" role="group" aria-label="มุมมอง">
          <button
            aria-pressed={view === "table"}
            onClick={() => setView("table")}
          >
            <Ic name="table" size={16} />
            ตาราง
          </button>
          <button
            aria-pressed={view === "week"}
            onClick={() => setView("week")}
          >
            <Ic name="bookings" size={16} />
            ปฏิทินสัปดาห์
          </button>
        </div>
      </div>

      {error && (
        <div className="ab-alert" role="alert">
          {error}
        </div>
      )}

      {view === "table" ? (
        <>
          <div className="ab-chips" role="tablist" aria-label="กรองตามสถานะ">
            {STATUSES.map(([k, label, icon]) => (
              <button
                key={k}
                role="tab"
                aria-selected={status === k}
                className={"ab-chip " + (k || "all")}
                onClick={() => setStatus(k)}
              >
                <span className="ab-chip-ic">
                  <Ic name={icon} size={18} />
                </span>
                <b>{all ? counts[k] || 0 : "–"}</b>
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="ab-tools">
            <label className="ab-search">
              <Ic name="search" size={18} />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ค้นหาชื่อผู้ป่วย เบอร์โทร หรือ HN"
                aria-label="ค้นหา"
              />
            </label>
            <WeekNav
              week={week}
              onChange={(w) => {
                setWeek(w);
                setDay(null);
              }}
              allowAll
            />
            {day && (
              <button
                className="ab-tag"
                onClick={() => setDay(null)}
                aria-label="ล้างตัวกรองวัน"
              >
                {shortDay(day)} <Ic name="close" size={14} />
              </button>
            )}
            <select
              className="ab-select"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              aria-label="ช่วงเวลา"
            >
              <option value="">ทุกช่วงเวลา</option>
              <option value="AM">ช่วงเช้า</option>
              <option value="PM">ช่วงบ่าย</option>
            </select>
            <select
              className="ab-select"
              value={pkg}
              onChange={(e) => setPkg(e.target.value)}
              aria-label="แพ็กเกจ"
            >
              <option value="">ทุกแพ็กเกจ</option>
              {packages.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
              {anyNoPkg && <option value={NO_PKG}>{NO_PKG}</option>}
            </select>
            <span className="ab-sort">เรียงตามวันนัดที่ใกล้ที่สุด</span>
          </div>

          {!all ? (
            <div className="ab-card ab-loading">กำลังโหลด…</div>
          ) : !rows.length ? (
            <div className="ab-card ab-empty">
              <span className="ab-empty-ic">
                <Ic name="bookings" size={34} />
              </span>
              <h2>
                {q || week || day || period || pkg
                  ? "ไม่พบรายการที่ตรงกับตัวกรอง"
                  : EMPTY[status][0]}
              </h2>
              <p>
                {q || week || day || period || pkg
                  ? "ลองล้างคำค้นหาหรือเปลี่ยนสัปดาห์ / ช่วงเวลา / แพ็กเกจ"
                  : EMPTY[status][1]}
              </p>
              <div className="ab-empty-actions">
                <button
                  className="ab-btn dark"
                  onClick={() => {
                    setStatus("");
                    setQuery("");
                    setWeek(null);
                    setDay(null);
                    setPeriod("");
                    setPkg("");
                  }}
                >
                  ดูการจองทั้งหมด
                </button>
                <button
                  className="ab-btn light"
                  onClick={() => setView("week")}
                >
                  เปิดปฏิทินสัปดาห์
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="ab-tablewrap">
                <table className="ab-table">
                  <colgroup>
                    <col style={{ width: "13%" }} />
                    <col style={{ width: "12%" }} />
                    <col style={{ width: "22%" }} />
                    <col style={{ width: "12%" }} />
                    <col style={{ width: "19%" }} />
                    <col style={{ width: "11%" }} />
                    <col style={{ width: "11%" }} />
                  </colgroup>
                  <thead>
                    <tr>
                      <th scope="col">วันนัด</th>
                      <th scope="col">ช่วง</th>
                      <th scope="col">ผู้ป่วย</th>
                      <th scope="col">เบอร์โทร</th>
                      <th scope="col">แพ็กเกจ</th>
                      <th scope="col">สถานะ</th>
                      <th scope="col">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((r) => (
                      <tr
                        key={r.id}
                        className={
                          (r.status === "canceled" ? "dim " : "") +
                          (open === r.id ? "sel" : "")
                        }
                        onClick={(e) =>
                          openRow(r.id, e.currentTarget.querySelector("button"))
                        }
                      >
                        <td data-label="วันนัด">
                          <b>{shortDay(r.date)}</b>
                          <small>จองเมื่อ {stamp(r.created_at)}</small>
                        </td>
                        <td data-label="ช่วง">
                          <SessionPill
                            session={r.session}
                            start={r.session_start}
                          />
                        </td>
                        <td data-label="ผู้ป่วย">
                          <div className="ab-person">
                            <span className="ab-avatar" aria-hidden="true">
                              {initials(r.patient.display_name)}
                            </span>
                            <div>
                              <b>{r.patient.display_name || "-"}</b>
                              <small>{idText(r.patient)}</small>
                            </div>
                          </div>
                        </td>
                        <td data-label="เบอร์โทร">
                          {phoneText(r.patient.phone)}
                        </td>
                        <td data-label="แพ็กเกจ">
                          <span className="ab-pkg">{r.packages[0] || pkgText(r)}</span>
                          {r.packages.length > 1 && (
                            <small>+ อีก {r.packages.length - 1} รายการ</small>
                          )}
                        </td>
                        <td data-label="สถานะ">
                          <StatusPill status={r.status} />
                        </td>
                        <td data-label="จัดการ">
                          {r.status === "pending_staff" ? (
                            <button
                              className="ab-btn dark small"
                              aria-label={`ยืนยันการจองของ ${r.patient.display_name || ""}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                openRow(r.id, e.currentTarget);
                              }}
                            >
                              <Ic name="tick" size={16} />
                              ยืนยัน
                            </button>
                          ) : (
                            <button
                              className="ab-btn light small"
                              onClick={(e) => {
                                e.stopPropagation();
                                openRow(r.id, e.currentTarget);
                              }}
                            >
                              ดูรายละเอียด
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="ab-pager">
                <span>
                  แสดง {(page - 1) * PAGE_SIZE + 1}–
                  {Math.min(page * PAGE_SIZE, rows.length)} จาก {rows.length}{" "}
                  รายการ
                </span>
                {pages > 1 && (
                  <nav aria-label="เลขหน้า">
                    <button
                      className="ab-page"
                      disabled={page === 1}
                      onClick={() => setPage(page - 1)}
                      aria-label="หน้าก่อน"
                    >
                      <Ic name="prev" size={16} />
                    </button>
                    {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
                      <button
                        key={n}
                        className="ab-page"
                        aria-current={n === page ? "page" : undefined}
                        onClick={() => setPage(n)}
                      >
                        {n}
                      </button>
                    ))}
                    <button
                      className="ab-page"
                      disabled={page === pages}
                      onClick={() => setPage(page + 1)}
                      aria-label="หน้าถัดไป"
                    >
                      <Ic name="chevron" size={16} />
                    </button>
                  </nav>
                )}
              </div>
            </>
          )}
        </>
      ) : (
        <WeekView
          all={all}
          config={config}
          week={calWeek}
          setWeek={setWeek}
          thisWeek={thisWeek}
          onOpen={openRow}
          onMore={seeMore}
        />
      )}

      {open && (
        <DetailPanel
          id={open}
          all={all || []}
          config={config}
          onClose={closePanel}
          onChanged={load}
        />
      )}
    </div>
  );
}

function WeekNav({
  week,
  onChange,
  allowAll,
  thisWeek = mondayOf(todayIso()),
}) {
  return (
    <div className="ab-week">
      <button
        className="ab-round"
        aria-label="สัปดาห์ก่อน"
        onClick={() => onChange(addDays(week || thisWeek, -7))}
      >
        <Ic name="prev" size={16} />
      </button>
      <span className="ab-week-label">
        {week ? weekLabel(week) : "ทุกสัปดาห์"}
      </span>
      <button
        className="ab-round"
        aria-label="สัปดาห์ถัดไป"
        onClick={() => onChange(addDays(week || thisWeek, 7))}
      >
        <Ic name="chevron" size={16} />
      </button>
      {allowAll && week && (
        <button className="ab-link" onClick={() => onChange(null)}>
          ทุกสัปดาห์
        </button>
      )}
    </div>
  );
}

function SessionPill({ session, start }) {
  return (
    <span className={"ab-session " + session}>
      {SESSION[session]}
      {start ? ` · ${start}` : ""}
    </span>
  );
}
function StatusPill({ status }) {
  return (
    <span className={"ab-status " + status}>
      <i aria-hidden="true" />
      {STATUS[status] || status}
    </span>
  );
}

// ---------- week calendar ----------
function WeekView({ all, config, week, setWeek, thisWeek, onOpen, onMore }) {
  const days = Array.from({ length: 5 }, (_, i) => addDays(week, i));
  const today = todayIso();
  return (
    <>
      <div className="ab-tools">
        <WeekNav week={week} onChange={setWeek} thisWeek={thisWeek} />
        <button className="ab-btn peri small" onClick={() => setWeek(thisWeek)}>
          วันนี้
        </button>
        <div className="ab-legend" aria-label="คำอธิบายสี">
          <span>
            <i className="pending_staff" />
            รอเจ้าหน้าที่
          </span>
          <span>
            <i className="confirmed" />
            ยืนยันแล้ว
          </span>
          <span>
            <i className="canceled" />
            ยกเลิกแล้ว
          </span>
        </div>
      </div>
      {!all ? (
        <div className="ab-card ab-loading">กำลังโหลด…</div>
      ) : (
        <div className="ab-calwrap">
          <div className="ab-cal">
            <div className="ab-cal-corner" />
            {days.map((d) => (
              <div
                key={d}
                className={"ab-cal-day" + (d === today ? " today" : "")}
              >
                <span>{fmt(d, { weekday: "short" })}</span>
                <b>{parse(d).getDate()}</b>
              </div>
            ))}
            {["AM", "PM"].map((s) => (
              <React.Fragment key={s}>
                <div className={"ab-cal-row " + s}>
                  <b>{SESSION[s]}</b>
                  <small>
                    {(config?.sessions.find((x) => x.name === s) || {}).start ||
                      ""}{" "}
                    น.
                  </small>
                </div>
                {days.map((d) => {
                  const si = seatInfo(config, all, d, s);
                  const items = all
                    .filter((r) => r.date === d && r.session === s)
                    .sort(
                      (a, b) =>
                        (a.status === "canceled") - (b.status === "canceled") ||
                        a.created_at.localeCompare(b.created_at),
                    );
                  return (
                    <div key={d + s} className="ab-cell">
                      {si && !si.closed ? (
                        <>
                          <div className="ab-cell-top">
                            <span>
                              จำนวนรับจอง {si.used}/{si.capacity}
                            </span>
                            <span className={si.free === 0 ? "full" : ""}>
                              {si.free === 0 ? "เต็ม" : `ว่าง ${si.free}`}
                            </span>
                          </div>
                          <div className="ab-cap">
                            <i
                              className={barTone(si)}
                              style={{
                                width:
                                  (si.capacity
                                    ? Math.min(
                                        100,
                                        (si.used / si.capacity) * 100,
                                      )
                                    : 0) + "%",
                              }}
                            />
                          </div>
                        </>
                      ) : si ? (
                        <div className="ab-cell-top">
                          <span>ปิดรับนัด</span>
                        </div>
                      ) : null}
                      {items.slice(0, 3).map((r) => (
                        <button
                          key={r.id}
                          className={"ab-mini " + r.status}
                          onClick={(e) => onOpen(r.id, e.currentTarget)}
                        >
                          <span className="ab-avatar sm" aria-hidden="true">
                            {initials(r.patient.display_name)}
                          </span>
                          <span className="ab-mini-text">
                            <b>{r.patient.display_name || "-"}</b>
                            <small>{r.packages[0] || pkgText(r)}</small>
                          </span>
                          <i
                            className={"ab-dot " + r.status}
                            aria-hidden="true"
                            title={STATUS[r.status]}
                          />
                          <span className="ab-sr">{STATUS[r.status]}</span>
                        </button>
                      ))}
                      {items.length > 3 && (
                        <button
                          className="ab-link"
                          onClick={() => onMore(d, s)}
                        >
                          + อีก {items.length - 3} รายการ
                        </button>
                      )}
                    </div>
                  );
                })}
              </React.Fragment>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

// ---------- detail panel (logic of the old Detail: load, slip preview, confirm with slip + HN) ----------
function DetailPanel({ id, all, config, onClose, onChanged }) {
  const [b, setB] = useState(null);
  const [slip, setSlip] = useState(null);
  const [file, setFile] = useState(null);
  const [hn, setHn] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const panel = useRef(null);
  const closeBtn = useRef(null);

  const load = useCallback(async () => {
    try {
      const d = await api("/admin/bookings/" + id);
      setB(d);
      setHn(d.patient.hn || "");
      setError("");
      setSlip(d.has_slip ? await imageUrl(`/admin/bookings/${id}/slip`) : null);
    } catch (e) {
      setError(e.message);
    }
  }, [id]);
  useEffect(() => {
    setB(null);
    setFile(null);
    load();
  }, [load]);

  async function confirm(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      form.append("slip", file);
      form.append("hn", hn);
      await api(`/admin/bookings/${id}/confirm`, { method: "POST", form });
      await load();
      onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  // Esc closes, Tab stays inside the panel
  useEffect(() => {
    closeBtn.current?.focus();
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !panel.current) return;
      const f = panel.current.querySelectorAll(
        'button, [href], input, select, textarea, summary, [tabindex]:not([tabindex="-1"])',
      );
      const list = [...f].filter((x) => !x.disabled && x.offsetParent !== null);
      if (!list.length) return;
      const first = list[0],
        last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const si = b && seatInfo(config, all, b.date, b.session);
  const history = b
    ? [
        ["จองผ่าน LINE", b.created_at],
        b.medhis_keyed_at && ["ทำนัดลง MEDHIS", b.medhis_keyed_at],
        b.slip_sent_at && ["ส่งใบนัดให้ผู้ป่วยทาง LINE", b.slip_sent_at],
        b.canceled_at && [
          `ยกเลิก (${b.cancel_reason || "ไม่ระบุเหตุผล"})`,
          b.canceled_at,
        ],
        b.medhis_canceled_at && ["ยกเลิกใน MEDHIS แล้ว", b.medhis_canceled_at],
      ].filter(Boolean)
    : [];

  return (
    <div
      className="ab-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        className="ab-panel"
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ab-panel-title"
      >
        <div className="ab-panel-head">
          <button
            ref={closeBtn}
            className="ab-round"
            onClick={onClose}
            aria-label="ปิด"
          >
            <Ic name="close" size={18} />
          </button>
          <span className="ab-ref">#{id.slice(-8).toUpperCase()}</span>
          {b && <StatusPill status={b.status} />}
        </div>

        {!b ? (
          <div className="ab-panel-body">
            {error ? (
              <div className="ab-alert" role="alert">
                {error}
              </div>
            ) : (
              <p className="ab-muted">กำลังโหลด…</p>
            )}
          </div>
        ) : (
          <>
            <div className="ab-panel-body">
              <div className="ab-who">
                <span className="ab-avatar lg" aria-hidden="true">
                  {initials(b.patient.display_name)}
                </span>
                <div className="ab-who-text">
                  <h2 id="ab-panel-title">
                    {b.patient.full_name || b.patient.display_name || "-"}
                  </h2>
                  <p>
                    {idText(b.patient)}
                    {b.patient.national_id ? ` · ${b.patient.national_id}` : ""}
                  </p>
                </div>
                {b.patient.phone && (
                  <a
                    className="ab-round dark"
                    href={`tel:${b.patient.phone}`}
                    aria-label={`โทรหา ${phoneText(b.patient.phone)}`}
                  >
                    <Ic name="call" size={18} />
                  </a>
                )}
              </div>

              <div className="ab-info">
                <div>
                  <span>วันนัด</span>
                  <b>
                    {fmt(b.date, {
                      weekday: "long",
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    }).replace("พ.ศ. ", "")}
                  </b>
                </div>
                <div>
                  <span>ช่วงเวลา</span>
                  <b>
                    <SessionPill session={b.session} start={b.session_start} />
                  </b>
                </div>
                <div>
                  <span>จองเมื่อ</span>
                  <b>{stamp(b.created_at)}</b>
                </div>
                <div>
                  <span>เบอร์โทร</span>
                  <b>{phoneText(b.patient.phone)}</b>
                </div>
                <div>
                  <span>ช่องทาง</span>
                  <b>LINE OA</b>
                </div>
                <div>
                  <span>ลักษณะ</span>
                  <b>
                    {b.needs_fasting ? "งดอาหาร" : "ไม่งดอาหาร"} ·{" "}
                    {b.needs_blood ? "เจาะเลือด" : "ไม่เจาะเลือด"}
                  </b>
                </div>
                {si && !si.closed && (
                  <div className="ab-info-wide">
                    <span>
                      จำนวนรับจองช่วงนี้ {si.used}/{si.capacity} ·{" "}
                      {si.free === 0 ? "เต็ม" : `ว่าง ${si.free}`}
                    </span>
                    <div className="ab-cap">
                      <i
                        className={barTone(si)}
                        style={{
                          width:
                            (si.capacity
                              ? Math.min(100, (si.used / si.capacity) * 100)
                              : 0) + "%",
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>

              <section>
                <h3>แพ็กเกจที่เลือก</h3>
                {b.without_package && (
                  <p className="ab-muted">
                    ผู้ป่วยจองโดยยังไม่เลือกแพ็กเกจ ให้ช่วยเลือกแพ็กเกจในวันตรวจ
                    (ระบบนับเป็นงดอาหาร + เจาะเลือด จึงรับเฉพาะช่วงเช้า)
                  </p>
                )}
                <div className="ab-pkgs">
                  {b.packages.map((p, i) => (
                    <div key={p} className="ab-pkgcard">
                      <span className="ab-pkg-ic">
                        <Ic name={i === 0 ? "package" : "addon"} size={18} />
                      </span>
                      <div>
                        <b>{p}</b>
                        <small>
                          {i === 0 ? "แพ็กเกจหลัก" : "รายการเพิ่มเติม"}
                        </small>
                      </div>
                    </div>
                  ))}
                </div>
                {b.items.length > 0 && (
                  <details className="ab-items">
                    <summary>รายการตรวจ {b.items.length} รายการ</summary>
                    <ul>
                      {b.items.map((i) => (
                        <li key={i.code}>{i.name}</li>
                      ))}
                    </ul>
                  </details>
                )}
              </section>

              <section>
                <h3>สถานะ MEDHIS</h3>
                <div
                  className={
                    "ab-medhis" +
                    (b.medhis_keyed_at || b.slip_sent_at ? " done" : "")
                  }
                >
                  <Ic name="medhis" size={18} />
                  {b.status === "pending_staff" ? (
                    <span>
                      ยังไม่ได้ทำนัดใน MEDHIS · ทำนัดใน MEDHIS
                      แล้วแนบใบนัดด้านล่างเพื่อยืนยัน
                    </span>
                  ) : b.slip_sent_at ? (
                    <span>ส่งใบนัดแล้วเมื่อ {stamp(b.slip_sent_at)}</span>
                  ) : (
                    <span>{STATUS[b.status]}</span>
                  )}
                </div>
              </section>

              {b.status === "pending_staff" && (
                <section>
                  <h3>ทำนัดลง MEDHIS แล้วส่งใบนัด</h3>
                  <form id="ab-confirm" className="ab-form" onSubmit={confirm}>
                    <label>
                      <span>HN (ถ้ามี)</span>
                      <input
                        value={hn}
                        onChange={(e) => setHn(e.target.value)}
                      />
                    </label>
                    <label>
                      <span>ไฟล์ใบนัด (JPEG หรือ PNG)</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png"
                        onChange={(e) => setFile(e.target.files[0] || null)}
                        required
                      />
                    </label>
                    {si && !si.closed && si.free === 0 && (
                      <div className="ab-warn" role="status">
                        ช่วงนี้เต็มแล้ว ({si.used}/{si.capacity})
                        ตรวจให้แน่ใจก่อนยืนยัน
                      </div>
                    )}
                  </form>
                </section>
              )}

              {slip && (
                <section>
                  <h3>ใบนัดที่ส่งแล้ว</h3>
                  <img className="ab-slip" src={slip} alt="ใบนัด" />
                </section>
              )}

              <section>
                <h3>ประวัติ</h3>
                <ol className="ab-timeline">
                  {history.map(([label, at]) => (
                    <li key={label}>
                      <b>{label}</b>
                      <small>{stamp(at)}</small>
                    </li>
                  ))}
                </ol>
              </section>

              {error && (
                <div className="ab-alert" role="alert">
                  {error}
                </div>
              )}
            </div>

            {b.status === "pending_staff" && (
              <div className="ab-panel-foot">
                <button
                  type="submit"
                  form="ab-confirm"
                  className="ab-btn dark big"
                  disabled={busy || !file}
                >
                  <Ic name="tick" size={18} />
                  {busy ? "กำลังส่ง…" : "ยืนยันนัดและส่งใบนัด"}
                </button>
              </div>
            )}
          </>
        )}
      </aside>
    </div>
  );
}
