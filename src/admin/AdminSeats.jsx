import React, { useEffect, useMemo, useState } from "react";
import { api } from "../api.js";
import Ic from "./staffIcons.jsx";
import "./adminseats.css";

// Staff "ที่นั่ง" tab. UI only — same data as before: GET /admin/occupancy (next 10 working days).
// Edit buttons go to the existing ตั้งค่า tab (onGo("settings")).

const NEAR_FULL = 0.8;
const pad = (n) => String(n).padStart(2, "0");
const isoOf = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (iso) => new Date(iso + "T00:00:00");
const fmt = (iso, o) =>
  parse(iso).toLocaleDateString("th-TH", o).replace("พ.ศ. ", "");
const pct = (a, b) => (b ? Math.min(100, (a / b) * 100) : 0);
const pctText = (a, b) =>
  b ? `${(Math.round((a / b) * 1000) / 10).toLocaleString("th-TH")}%` : "–";

function rangeText(first, last) {
  const a = parse(first),
    b = parse(last);
  const y = fmt(last, { year: "numeric" });
  if (a.getMonth() === b.getMonth())
    return `${a.getDate()}–${b.getDate()} ${fmt(last, { month: "short" })} ${y}`;
  return `${a.getDate()} ${fmt(first, { month: "short" })} – ${b.getDate()} ${fmt(last, { month: "short" })} ${y}`;
}

// Seats of a confirmed booking the patient canceled stay taken until staff
// press "ยกเลิกใน MEDHIS แล้ว" (rule 2026-12-12), so they are not free yet.
const waitOf = (s) => s.waiting_medhis_cancel || 0;

function dayStatus(r) {
  const cap = r.AM.capacity + r.PM.capacity;
  const used = r.AM.booked + r.PM.booked + waitOf(r.AM) + waitOf(r.PM);
  const free = Math.max(0, cap - used);
  if (cap && used >= cap) return { kind: "full", label: "เต็ม", free };
  if (cap && used / cap >= NEAR_FULL)
    return { kind: "near", label: `ใกล้เต็ม · ว่าง ${free}`, free };
  return { kind: "ok", label: `ว่าง ${free}`, free };
}

export default function AdminSeats({ onGo }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [month, setMonth] = useState(null);

  useEffect(() => {
    api("/admin/occupancy")
      .then(setRows)
      .catch((e) => setError(e.message));
  }, []);

  const t = useMemo(() => {
    if (!rows || !rows.length) return null;
    const sum = (f) => rows.reduce((n, r) => n + f(r), 0);
    const bloodUnlimited = rows.some((r) => r.PM.blood_max == null);
    const am = {
      booked: sum((r) => r.AM.booked),
      held: sum((r) => r.AM.held),
      wait: sum((r) => waitOf(r.AM)),
      cap: sum((r) => r.AM.capacity),
    };
    const pm = {
      booked: sum((r) => r.PM.booked),
      held: sum((r) => r.PM.held),
      wait: sum((r) => waitOf(r.PM)),
      cap: sum((r) => r.PM.capacity),
    };
    const blood = {
      booked: sum((r) => r.PM.blood),
      cap: bloodUnlimited ? null : sum((r) => r.PM.blood_max || 0),
    };
    return {
      am,
      pm,
      blood,
      booked: am.booked + pm.booked,
      cap: am.cap + pm.cap,
      held: am.held + pm.held,
      wait: am.wait + pm.wait,
    };
  }, [rows]);

  const shown = (rows || []).filter((r) => {
    if (filter === "booked") return r.AM.booked + r.PM.booked > 0;
    if (filter === "near") return dayStatus(r).kind !== "ok";
    return true;
  });

  const today = isoOf(new Date());
  const first = rows && rows.length ? rows[0].date : today;
  const last = rows && rows.length ? rows[rows.length - 1].date : today;
  const calMonth = month || first.slice(0, 7);

  return (
    <div className="as">
      <div className="as-head">
        <div>
          <span className="as-tag">10 วันทำการถัดไป</span>
          <h1>จัดการรอบรับบริการ</h1>
          <p className="as-sub">
            จำนวนที่จองแล้วต่อความจุ
            {rows && rows.length ? ` · ${rangeText(first, last)}` : ""}
          </p>
          <p className="as-sub">
            ที่นั่ง "รอยกเลิกใน MEDHIS" ยังจองไม่ได้
            จนกว่าจะปิดงานในแท็บงานยกเลิกใน MEDHIS
          </p>
        </div>
        <button className="as-edit" onClick={() => onGo("settings")}>
          แก้ไขความจุ{" "}
          <span className="as-edit-ic">
            <Ic name="pencil" size={18} />
          </span>
        </button>
      </div>

      {error && (
        <div className="as-alert" role="alert">
          {error}
        </div>
      )}

      <div className="as-top">
        <div className="as-left">
          <section className="as-total">
            <svg className="as-deco" viewBox="0 0 260 200" aria-hidden="true">
              <path
                d="M150 -20 a110 110 0 0 0 110 110 V-20 Z"
                fill="rgba(255,255,255,.6)"
              />
              <circle cx="250" cy="150" r="62" fill="#6179FA" />
            </svg>
            <div className="as-total-body">
              <span className="as-total-label">จองแล้วทั้งหมด</span>
              <div className="as-total-num">
                <b>{t ? t.booked : "–"}</b>
                <span>/ {t ? t.cap : "–"} ที่</span>
              </div>
              <div className="as-bar lime">
                <i style={{ width: t ? pct(t.booked, t.cap) + "%" : 0 }} />
              </div>
              {t && t.held > 0 && (
                <small className="as-held">+{t.held} กำลังเลือก</small>
              )}
              {t && t.wait > 0 && (
                <small className="as-held">
                  +{t.wait} รอยกเลิกใน MEDHIS
                </small>
              )}
            </div>
            {t && (
              <div className="as-total-pills">
                <span className="as-pill dark">
                  ว่างอีก {Math.max(0, t.cap - t.booked - t.wait)} ที่
                </span>
                <span className="as-pill white">
                  ใช้ไป {pctText(t.booked, t.cap)}
                </span>
              </div>
            )}
          </section>

          <div className="as-sessions">
            <SessionCard
              icon="sun"
              title="ช่วงเช้า"
              s={t && t.am}
              days={rows && rows.length}
            />
            <SessionCard
              icon="sunset"
              title="ช่วงบ่าย"
              s={t && t.pm}
              days={rows && rows.length}
            />
            <SessionCard
              icon="blood"
              title="เจาะเลือดช่วงบ่าย"
              s={t && t.blood}
              days={rows && rows.length}
              blood
            />
          </div>
        </div>

        <MonthCalendar
          month={calMonth}
          setMonth={setMonth}
          rows={rows || []}
          today={today}
          canPrev={calMonth > first.slice(0, 7)}
          canNext={calMonth < last.slice(0, 7)}
        />
      </div>

      <section className="as-card">
        <div className="as-card-head">
          <h2>รายวัน</h2>
          <div className="as-filter" role="group" aria-label="กรองวัน">
            {[
              ["all", "ทั้งหมด"],
              ["booked", "มีการจอง"],
              ["near", "ใกล้เต็ม"],
            ].map(([k, label]) => (
              <button
                key={k}
                aria-pressed={filter === k}
                onClick={() => setFilter(k)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {!rows ? (
          <p className="as-empty">กำลังโหลด…</p>
        ) : !shown.length ? (
          <p className="as-empty">
            {filter === "near"
              ? "ไม่มีวันที่ใกล้เต็ม"
              : filter === "booked"
                ? "ยังไม่มีวันที่มีการจอง"
                : "ไม่มีวันทำการที่เปิดรับ"}
          </p>
        ) : (
          <div className="as-tablewrap">
            <table className="as-table">
              <colgroup>
                <col style={{ width: "24%" }} />
                <col style={{ width: "19%" }} />
                <col style={{ width: "19%" }} />
                <col style={{ width: "19%" }} />
                <col style={{ width: "12%" }} />
                <col style={{ width: "7%" }} />
              </colgroup>
              <thead>
                <tr>
                  <th scope="col">วัน</th>
                  <th scope="col">เช้า</th>
                  <th scope="col">บ่าย</th>
                  <th scope="col">เจาะเลือดช่วงบ่าย</th>
                  <th scope="col">สถานะ</th>
                  <th scope="col">
                    <span className="as-sr">จัดการ</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => {
                  const n = r.AM.booked + r.PM.booked;
                  const st = dayStatus(r);
                  return (
                    <tr key={r.date}>
                      <td>
                        <div className="as-day">
                          <span className={"as-datebox" + (n ? " has" : "")}>
                            <small>{fmt(r.date, { weekday: "short" })}</small>
                            <b>{parse(r.date).getDate()}</b>
                          </span>
                          <div>
                            <b>
                              {fmt(r.date, {
                                weekday: "long",
                                day: "numeric",
                                month: "short",
                              })}
                            </b>
                            <small>
                              {n ? `มีการจอง ${n} รายการ` : "ยังไม่มีการจอง"}
                            </small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <Usage
                          booked={r.AM.booked}
                          cap={r.AM.capacity}
                          held={r.AM.held}
                          wait={waitOf(r.AM)}
                        />
                      </td>
                      <td>
                        <Usage
                          booked={r.PM.booked}
                          cap={r.PM.capacity}
                          held={r.PM.held}
                          wait={waitOf(r.PM)}
                        />
                      </td>
                      <td>
                        <Usage booked={r.PM.blood} cap={r.PM.blood_max} />
                      </td>
                      <td>
                        <span className={"as-status " + st.kind}>
                          <i aria-hidden="true" />
                          {st.label}
                        </span>
                      </td>
                      <td>
                        <button
                          className="as-go"
                          onClick={() => onGo("settings")}
                          aria-label={`จัดการ ${fmt(r.date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}`}
                        >
                          <Ic name="upright" size={18} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function SessionCard({ icon, title, s, days, blood }) {
  const unlimited = blood && s && s.cap == null;
  return (
    <section className="as-card as-session">
      <div className="as-session-top">
        <h2>{title}</h2>
        <span className="as-ic">
          <Ic name={icon} size={20} />
        </span>
      </div>
      <div className="as-session-num">
        <b>{s ? s.booked : "–"}</b>
        <span>{unlimited ? "ไม่จำกัด" : `/ ${s ? s.cap : "–"} ที่`}</span>
      </div>
      <div className="as-bar">
        <i
          style={{ width: s && !unlimited ? pct(s.booked, s.cap) + "%" : 0 }}
        />
      </div>
      <small className="as-session-foot">
        {s && days
          ? unlimited
            ? "ไม่ได้กำหนดเพดาน"
            : `${Math.round(s.cap / days)} ที่ต่อวัน · ${pctText(s.booked, s.cap)}`
          : "กำลังโหลด…"}
        {s && s.held > 0 ? ` · +${s.held} กำลังเลือก` : ""}
        {s && s.wait > 0 ? ` · +${s.wait} รอยกเลิกใน MEDHIS` : ""}
      </small>
    </section>
  );
}

function Usage({ booked, cap, held, wait }) {
  if (cap == null)
    return (
      <div className="as-use">
        <span>
          <b>{booked}</b> / ไม่จำกัด
        </span>
      </div>
    );
  return (
    <div className="as-use">
      <span>
        <b>{booked}</b> / {cap}
        {held ? <small> +{held} กำลังเลือก</small> : null}
        {wait ? <small> +{wait} รอยกเลิกใน MEDHIS</small> : null}
      </span>
      <div className="as-bar thin">
        <i style={{ width: pct(booked, cap) + "%" }} />
      </div>
    </div>
  );
}

function MonthCalendar({ month, setMonth, rows, today, canPrev, canNext }) {
  const [y, m] = month.split("-").map(Number);
  const firstDay = new Date(y, m - 1, 1);
  const lead = (firstDay.getDay() + 6) % 7;
  const daysIn = new Date(y, m, 0).getDate();
  const byDate = Object.fromEntries(
    rows.map((r) => [r.date, r.AM.booked + r.PM.booked]),
  );
  const cells = [
    ...Array(lead).fill(null),
    ...Array.from({ length: daysIn }, (_, i) => `${month}-${pad(i + 1)}`),
  ];
  const shift = (d) => {
    const x = new Date(y, m - 1 + d, 1);
    setMonth(`${x.getFullYear()}-${pad(x.getMonth() + 1)}`);
  };

  return (
    <section className="as-card as-cal">
      <div className="as-card-head">
        <h2>ปฏิทินรับจอง</h2>
        <div className="as-month">
          {(canPrev || canNext) && (
            <button
              className="as-mbtn"
              disabled={!canPrev}
              onClick={() => shift(-1)}
              aria-label="เดือนก่อน"
            >
              <Ic name="prev" size={16} />
            </button>
          )}
          <span>
            {firstDay
              .toLocaleDateString("th-TH", { month: "short", year: "numeric" })
              .replace("พ.ศ. ", "")}
          </span>
          {(canPrev || canNext) && (
            <button
              className="as-mbtn"
              disabled={!canNext}
              onClick={() => shift(1)}
              aria-label="เดือนถัดไป"
            >
              <Ic name="chevron" size={16} />
            </button>
          )}
        </div>
      </div>
      <div className="as-grid">
        {["จ", "อ", "พ", "พฤ", "ศ", "ส", "อา"].map((d) => (
          <span key={d} className="as-wd">
            {d}
          </span>
        ))}
        {cells.map((iso, i) => {
          if (!iso) return <span key={"x" + i} />;
          const open = iso in byDate;
          const cls = open && byDate[iso] > 0 ? "booked" : open ? "open" : "";
          const label = open
            ? byDate[iso] > 0
              ? `มีการจอง ${byDate[iso]} รายการ`
              : "เปิดรับจอง"
            : "";
          return (
            <span
              key={iso}
              className={"as-date " + cls + (iso === today ? " today" : "")}
              title={label || undefined}
            >
              {Number(iso.slice(8))}
              {label && <span className="as-sr"> {label}</span>}
            </span>
          );
        })}
      </div>
      <div className="as-legend">
        <span>
          <i className="open" />
          เปิดรับจอง
        </span>
        <span>
          <i className="booked" />
          มีการจองแล้ว
        </span>
        <span>
          <i className="today" />
          วันนี้
        </span>
      </div>
    </section>
  );
}
