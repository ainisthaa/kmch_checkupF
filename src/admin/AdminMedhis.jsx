import React, { useCallback, useEffect, useState } from "react";
import { api, SESSION } from "../api.js";
import "./adminmedhis.css";
import Ic from "./staffIcons.jsx";

// "งานยกเลิกใน MEDHIS" tab. UI only: same API as before
// (list: /admin/bookings?status=medhis_cancel, done: POST /admin/bookings/:id/medhis-canceled, then reload).
// Search and copy-HN work on the loaded list in the browser only.
// onGo(tab) switches tab in Admin.jsx.

const DAY = [
  "อาทิตย์",
  "จันทร์",
  "อังคาร",
  "พุธ",
  "พฤหัสบดี",
  "ศุกร์",
  "เสาร์",
];
const DAY_SHORT = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];
const MON = [
  "ม.ค.",
  "ก.พ.",
  "มี.ค.",
  "เม.ย.",
  "พ.ค.",
  "มิ.ย.",
  "ก.ค.",
  "ส.ค.",
  "ก.ย.",
  "ต.ค.",
  "พ.ย.",
  "ธ.ค.",
];

const pad = (n) => String(n).padStart(2, "0");
const toDate = (iso) => new Date(iso + "T00:00:00");
const dayMonth = (d) => `${d.getDate()} ${MON[d.getMonth()]}`;
const apptLong = (iso) => {
  const d = toDate(iso);
  return `${DAY[d.getDay()]} ${dayMonth(d)}`;
};
const apptShort = (iso) => {
  const d = toDate(iso);
  return `${DAY_SHORT[d.getDay()]} ${dayMonth(d)}`;
};
// canceled_at is shown as the server sends it (same as before), only split into date and time.
const cDate = (s) => (s ? s.slice(0, 10) : "");
const cTime = (s) => (s && s.length >= 16 ? s.slice(11, 16) : "");
const cDateText = (s, withYear) => {
  if (!cDate(s)) return "-";
  const d = toDate(cDate(s));
  return withYear ? `${dayMonth(d)} ${d.getFullYear()}` : dayMonth(d);
};

export default function AdminMedhis({ onGo }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [loadedAt, setLoadedAt] = useState(null);
  const [busy, setBusy] = useState(null);
  const [q, setQ] = useState("");

  const load = useCallback(
    () =>
      api("/admin/bookings?status=medhis_cancel")
        .then((r) => {
          setRows(r);
          setError("");
          setLoadedAt(new Date());
        })
        .catch((e) => setError(e.message)),
    [],
  );
  useEffect(() => {
    load();
  }, [load]);

  async function done(id) {
    setBusy(id);
    try {
      await api(`/admin/bookings/${id}/medhis-canceled`, { method: "POST" });
    } catch (e) {
      setError(e.message);
    }
    await load();
    setBusy(null);
  }

  const count = rows ? rows.length : 0;
  const s = rows && rows.length ? summary(rows) : null;
  const term = q.trim().toLowerCase();
  const shown = rows
    ? rows.filter(
        (r) =>
          !term ||
          (r.patient.display_name || "").toLowerCase().includes(term) ||
          (r.patient.hn || "").includes(term),
      )
    : [];

  return (
    <main className="am">
      <div className="am-head">
        <div>
          <h1>งานยกเลิกใน MEDHIS</h1>
          <p className="am-lead">
            นัดที่ผู้ป่วยยกเลิกหลังจากเจ้าหน้าที่ลงนัดใน MEDHIS ไปแล้ว
            ต้องเข้าไปยกเลิกใน MEDHIS ด้วย
            ที่นั่งของนัดเหล่านี้ยังถูกกันไว้ และจะว่างให้ผู้ป่วยคนอื่นจองได้เมื่อกด
            "ยกเลิกใน MEDHIS แล้ว"
          </p>
        </div>
        <div className="am-updated">
          {loadedAt && (
            <span>
              อัปเดตล่าสุด {pad(loadedAt.getHours())}:
              {pad(loadedAt.getMinutes())} น.
            </span>
          )}
          <button className="am-round" aria-label="รีเฟรชรายการ" onClick={load}>
            <Ic name="refresh" size={20} />
          </button>
        </div>
      </div>

      {error && (
        <div className="am-alert" role="alert">
          {error}
        </div>
      )}

      {s && (
        <div className="am-summary">
          <div className="am-stat lime">
            <span className="am-stat-ic dark">
              <Ic name="clock" size={22} />
            </span>
            <div className="am-stat-row">
              <span className="am-stat-num">{count}</span>
              <span className="am-stat-label">รายการรอยกเลิกใน MEDHIS</span>
            </div>
          </div>
          <div className="am-stat">
            <span className="am-stat-ic blue">
              <Ic name="bookings" size={22} />
            </span>
            <div>
              <div className="am-stat-val">
                {s.nearest ? apptShort(s.nearest) : "-"}
              </div>
              <div className="am-stat-label">
                นัดที่ใกล้ที่สุด · {daysText(s.nearest)}
              </div>
            </div>
          </div>
          <div className="am-stat">
            <span className="am-stat-ic grey">
              <Ic name="trash" size={22} />
            </span>
            <div>
              <div className="am-stat-val">
                {cTime(s.latest) ? `${cTime(s.latest)} น.` : "-"}
              </div>
              <div className="am-stat-label">
                ยกเลิกล่าสุด · {cDateText(s.latest, true)}
              </div>
            </div>
          </div>
        </div>
      )}

      <section className="am-card">
        <div className="am-card-head">
          <h2>
            รายการรอดำเนินการ{" "}
            <span className="am-chip">{rows ? count : "–"}</span>
          </h2>
          {count > 0 && (
            <div className="am-search">
              <label htmlFor="am-q" className="am-sr">
                ค้นหาชื่อหรือ HN
              </label>
              <Ic name="search" size={18} />
              <input
                id="am-q"
                type="search"
                placeholder="ค้นหาชื่อหรือ HN"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
          )}
        </div>

        {!rows ? (
          <p className="am-muted">
            {error ? "โหลดรายการไม่สำเร็จ" : "กำลังโหลด…"}
          </p>
        ) : !count ? (
          <Empty onGo={onGo} onRefresh={load} />
        ) : (
          <div className="am-scroll">
            <table className="am-t">
              <colgroup>
                <col style={{ width: "23%" }} />
                <col style={{ width: "16%" }} />
                <col style={{ width: "13%" }} />
                <col style={{ width: "11%" }} />
                <col style={{ width: "16%" }} />
                <col style={{ width: "21%" }} />
              </colgroup>
              <thead>
                <tr>
                  <th scope="col">ผู้ป่วย</th>
                  <th scope="col">วันนัดเดิม</th>
                  <th scope="col">ยกเลิกเมื่อ</th>
                  <th scope="col">เหตุผล</th>
                  <th scope="col">สถานะ</th>
                  <th scope="col">จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {!shown.length && (
                  <tr>
                    <td colSpan={6} className="am-none">
                      ไม่พบรายการที่ตรงกับ “{q.trim()}”
                    </td>
                  </tr>
                )}
                {shown.map((r) => (
                  <tr key={r.id}>
                    <th scope="row">
                      <div className="am-patient">
                        <span className="am-avatar" aria-hidden="true">
                          {initial(r.patient.display_name)}
                        </span>
                        <div className="am-who">
                          <div className="am-name">
                            {r.patient.display_name || "-"}
                          </div>
                          <div className="am-hn">
                            <span>HN {r.patient.hn || "-"}</span>
                            {r.patient.hn && <CopyHn hn={r.patient.hn} />}
                          </div>
                        </div>
                      </div>
                    </th>
                    <td>
                      <div className="am-strong">{apptLong(r.date)}</div>
                      <span className={"am-session " + r.session}>
                        <Ic
                          name={r.session === "PM" ? "sunset" : "sun"}
                          size={14}
                        />
                        {SESSION[r.session] || r.session}
                      </span>
                    </td>
                    <td className="am-num">
                      <div>{cDateText(r.canceled_at)}</div>
                      {cTime(r.canceled_at) && (
                        <div className="am-sub">{cTime(r.canceled_at)} น.</div>
                      )}
                    </td>
                    <td>
                      <span className="am-tag">
                        {r.cancel_reason || "ไม่ระบุ"}
                      </span>
                    </td>
                    <td>
                      <span className="am-status">
                        <i aria-hidden="true" />
                        รอยกเลิกใน MEDHIS
                      </span>
                    </td>
                    <td className="am-act">
                      <button
                        className="am-btn primary"
                        disabled={busy === r.id}
                        onClick={() => done(r.id)}
                      >
                        <Ic name="tick" size={16} strokeWidth={2.2} />
                        {busy === r.id
                          ? "กำลังบันทึก…"
                          : "ยกเลิกใน MEDHIS แล้ว"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

function Empty({ onGo, onRefresh }) {
  return (
    <div className="am-empty">
      <div className="am-empty-art" aria-hidden="true">
        <span className="am-empty-big">
          <Ic name="tick" size={52} strokeWidth={2} />
        </span>
        <span className="am-empty-small">
          <Ic name="medhis" size={18} />
        </span>
      </div>
      <h3>ไม่มีงานค้าง</h3>
      <p>
        นัดที่ผู้ป่วยยกเลิกถูกยกเลิกใน MEDHIS ครบแล้ว ถ้ามีผู้ป่วยยกเลิกนัดที่ลง
        MEDHIS ไปแล้ว รายการจะขึ้นที่หน้านี้
      </p>
      <div className="am-empty-actions">
        <button className="am-btn dark" onClick={() => onGo("bookings")}>
          ไปที่รายการจอง
          <Ic name="arrow" size={18} />
        </button>
        <button className="am-btn ghost" onClick={onRefresh}>
          <Ic name="refresh" size={18} />
          รีเฟรช
        </button>
      </div>
    </div>
  );
}

function CopyHn({ hn }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return undefined;
    const t = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(t);
  }, [copied]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(hn);
      setCopied(true);
    } catch {
      /* clipboard blocked */
    }
  }
  return (
    <button
      className={"am-copy" + (copied ? " done" : "")}
      aria-label={`คัดลอก HN ${hn}`}
      onClick={copy}
    >
      <Ic name={copied ? "tick" : "copy"} size={13} strokeWidth={2} />
      <span aria-live="polite">{copied ? "คัดลอกแล้ว" : "คัดลอก"}</span>
    </button>
  );
}

function summary(rows) {
  const dates = rows
    .map((r) => r.date)
    .filter(Boolean)
    .sort();
  const cancels = rows
    .map((r) => r.canceled_at)
    .filter(Boolean)
    .sort();
  return { nearest: dates[0], latest: cancels[cancels.length - 1] };
}

function daysText(iso) {
  if (!iso) return "-";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const n = Math.round((toDate(iso) - today) / 86400000);
  if (n === 0) return "วันนี้";
  if (n === 1) return "พรุ่งนี้";
  return n > 0 ? `อีก ${n} วัน` : `ผ่านมาแล้ว ${-n} วัน`;
}

function initial(name) {
  const s = (name || "").replace(/^HN\s*/, "").trim();
  return s ? s[0] : "?";
}
