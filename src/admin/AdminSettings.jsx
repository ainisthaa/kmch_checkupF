import React, { useEffect, useState } from "react";
import { api } from "../api.js";
import Ic from "./staffIcons.jsx";
import { DateField, NumberField, TimeField } from "./Pickers.jsx";
import "./adminsettings.css";

// Staff "ตั้งค่า" tab. Calls: GET /admin/config, PUT /admin/config, PUT /admin/overrides,
// DELETE /admin/overrides/:date.
// Saved at once: the per-day overrides. The holiday list moved to its own tab (AdminHolidays.jsx).
// The OPD 1 / OPD 2 / คลินิก circles only switch what is shown: OPD 2 is a static "not open yet" page
// and คลินิก has no page yet; every value below belongs to OPD 1.
// Saved with the "บันทึกการตั้งค่า" button: capacity, booking rules and prep notes (EDITABLE below).
// Summary cards and the patient preview are display only.

const DOCUMENTS = "เตรียมบัตรประชาชน และบัตรนักศึกษาหรือบุคลากร";
const NOTES = [
  ["fasting", "เมื่อต้องงดอาหาร"],
  ["blood", "เมื่อมีเจาะเลือด"],
  ["pm_blood", "เจาะเลือดช่วงบ่าย (เวลามาถึง)"],
];

const parse = (iso) => new Date(iso + "T00:00:00");
const fmt = (iso, o) =>
  parse(iso).toLocaleDateString("th-TH", o).replace("พ.ศ. ", "");
const dayName = (iso) => fmt(iso, { weekday: "long" }).replace(/^วัน/, "");
const num = (v) => (v === "" || v == null ? 0 : Number(v) || 0);

// Fields saved by the "บันทึกการตั้งค่า" button (PUT /admin/config). The holiday list and the
// per-day overrides save on their own and must not overwrite unsaved edits to these.
const editable = (c) => ({
  sessions: c.sessions.map(({ name, start, capacity, blood_max }) => ({
    name,
    start,
    capacity: String(capacity ?? ""),
    blood_max: blood_max == null ? "" : String(blood_max),
  })),
  days_shown: String(c.days_shown ?? ""),
  day_cutoff: c.day_cutoff || "",
  min_lead_working_days: String(c.min_lead_working_days ?? ""),
  hold_ttl_minutes: String(c.hold_ttl_minutes ?? ""),
  notes: { fasting: "", blood: "", pm_blood: "", ...c.notes },
});
const KEYS = ["sessions", "days_shown", "day_cutoff", "min_lead_working_days", "hold_ttl_minutes", "notes"];
const pick = (c) => Object.fromEntries(KEYS.map((k) => [k, c[k]]));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isInt = (v, lo, hi) =>
  /^\d+$/.test(String(v).trim()) && Number(v) >= lo && Number(v) <= hi;

// Same ranges as the backend (service.update_config); returns a Thai message or "".
function check(e) {
  const SES = { AM: "ช่วงเช้า", PM: "ช่วงบ่าย" };
  for (const s of e.sessions) {
    if (!s.start) return `กรุณาใส่เวลาเริ่ม${SES[s.name]}`;
    if (!isInt(s.capacity, 0, 200))
      return `จำนวนที่รับได้ของ${SES[s.name]}ต้องเป็นเลข 0–200`;
    if (s.blood_max.trim() !== "" && !isInt(s.blood_max, 0, 200))
      return `เจาะเลือดสูงสุดของ${SES[s.name]}ต้องเป็นเลข 0–200 หรือเว้นว่าง`;
  }
  if (!isInt(e.days_shown, 1, 30)) return "จำนวนวันที่แสดงต้องเป็นเลข 1–30";
  if (!e.day_cutoff) return "กรุณาใส่เวลาตัดรอบ";
  if (!isInt(e.min_lead_working_days, 0, 30))
    return "จองล่วงหน้าต้องเป็นเลข 0–30 วันทำการ";
  if (!isInt(e.hold_ttl_minutes, 1, 120))
    return "เวลากันที่นั่งต้องเป็นเลข 1–120 นาที";
  return "";
}

// Units shown as circles next to the heading. Only OPD 1 is open.
const UNITS = [
  { key: "opd1", label: "OPD 1", open: true },
  { key: "opd2", label: "OPD 2", open: false },
  { key: "clinic", label: "คลินิก", open: null }, // no page yet
];

export default function AdminSettings() {
  const [unit, setUnit] = useState("opd1");
  const [c, setC] = useState(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [saved, setSaved] = useState(null); // editable fields as last loaded / saved
  const [saving, setSaving] = useState(false);
  const [ov, setOv] = useState({
    date: "",
    closed: false,
    am_capacity: "",
    pm_capacity: "",
    pm_blood_max: "",
  });
  const [pv, setPv] = useState({ slot: "PM", fast: true, blood: true }); // preview only

  useEffect(() => {
    api("/admin/config")
      .then((r) => {
        setC(r);
        setSaved(editable(r));
      })
      .catch((e) => setError(e.message));
  }, []);
  if (!c)
    return (
      <div className="st">
        {error ? (
          <div className="st-alert error" role="alert">
            {error}
          </div>
        ) : (
          <p className="st-muted">กำลังโหลด…</p>
        )}
      </div>
    );

  const ses = (name) => c.sessions.find((s) => s.name === name);
  const setSes = (name, k, v) =>
    setC({
      ...c,
      sessions: c.sessions.map((s) => (s.name === name ? { ...s, [k]: v } : s)),
    });
  const run = async (fn) => {
    setError("");
    setMsg("");
    try {
      const r = await fn();
      setC((prev) => ({ ...prev, overrides: r.overrides }));
    } catch (e) {
      setError(e.message);
    }
  };

  const dirty = saved && !same(editable(c), saved);
  const saveSettings = async () => {
    setError("");
    setMsg("");
    const e = editable(c);
    const bad = check(e);
    if (bad) return setError(bad);
    setSaving(true);
    try {
      const r = await api("/admin/config", {
        method: "PUT",
        body: {
          sessions: e.sessions.map((s) => ({
            name: s.name,
            start: s.start,
            capacity: Number(s.capacity),
            blood_max: s.blood_max.trim() === "" ? null : Number(s.blood_max),
          })),
          days_shown: Number(e.days_shown),
          day_cutoff: e.day_cutoff,
          min_lead_working_days: Number(e.min_lead_working_days),
          hold_ttl_minutes: Number(e.hold_ttl_minutes),
          notes: e.notes,
        },
      });
      setC((prev) => ({ ...prev, ...pick(r) }));
      setSaved(editable(r));
      setMsg("บันทึกการตั้งค่าแล้ว มีผลกับการจองครั้งถัดไป");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };
  const undo = () => {
    setError("");
    setMsg("");
    setC((prev) => ({ ...prev, ...saved }));
  };

  const am = ses("AM"),
    pm = ses("PM");
  const step = (name, d) =>
    setSes(name, "capacity", Math.max(0, num(ses(name).capacity) + d));
  const items = [];
  if (pv.fast && (c.notes.fasting || "").trim()) items.push(c.notes.fasting);
  if (pv.blood && (c.notes.blood || "").trim()) items.push(c.notes.blood);
  if (pv.blood && pv.slot === "PM" && (c.notes.pm_blood || "").trim())
    items.push(c.notes.pm_blood);

  const summary = [
    [
      "queue",
      num(am.capacity) + num(pm.capacity),
      "คน/วัน",
      `รับได้รวม (เช้า ${num(am.capacity)} · บ่าย ${num(pm.capacity)})`,
    ],
    ["bookings", c.days_shown, "วัน", "เปิดให้เลือกในหน้าจอง"],
    ["clock", c.day_cutoff, "", "ตัดรอบทุกวัน"],
    ["arrow", c.min_lead_working_days, "วันทำการ", "ต้องจองล่วงหน้า"],
    ["seats", c.hold_ttl_minutes, "นาที", "กันที่นั่งระหว่างเลือก"],
  ];

  return (
    <div className="st">
      <div className="st-head">
        <div>
          <div className="st-title-row">
            <h1>ตั้งค่าระบบจอง</h1>
            <div className="st-units" role="group" aria-label="หน่วยบริการ">
              {UNITS.map((u) => (
                <button
                  type="button"
                  key={u.key}
                  className={
                    "st-unit-btn" +
                    (u.open === null ? " soon" : "") +
                    (unit === u.key ? " on" : "")
                  }
                  aria-current={unit === u.key ? "page" : undefined}
                  aria-disabled={u.open === null || undefined}
                  aria-label={
                    u.label +
                    (u.open === true
                      ? " เปิดให้บริการ"
                      : u.open === false
                        ? " ยังไม่เปิดให้บริการ"
                        : " ยังไม่มีหน้า")
                  }
                  title={u.open === null ? "ยังไม่มีหน้า" : undefined}
                  onClick={() => u.open !== null && setUnit(u.key)}
                >
                  {u.label}
                  {u.open !== null && (
                    <i className={"st-unit-dot" + (u.open ? " open" : "")} />
                  )}
                </button>
              ))}
            </div>
            <span className="st-unit-status">
              กำลังตั้งค่า {unit === "opd1" ? "OPD 1" : "OPD 2"} ·{" "}
              <span className={unit === "opd1" ? "open" : ""}>
                {unit === "opd1" ? "เปิดให้บริการ" : "ยังไม่เปิดให้บริการ"}
              </span>
            </span>
          </div>
        </div>
        {unit === "opd1" && (
          <div className="st-actions">
            {dirty && <span className="st-muted">มีการแก้ไขที่ยังไม่บันทึก</span>}
            <button
              type="button"
              className="st-btn ghost"
              disabled={!dirty || saving}
              onClick={undo}
            >
              ยกเลิกการแก้ไข
            </button>
            <button
              type="button"
              className="st-btn primary"
              disabled={!dirty || saving}
              onClick={saveSettings}
            >
              {saving ? "กำลังบันทึก…" : "บันทึกการตั้งค่า"}
            </button>
          </div>
        )}
      </div>
      {error && (
        <div className="st-alert error" role="alert">
          {error}
        </div>
      )}
      {msg && (
        <div className="st-alert ok" role="status">
          {msg}
        </div>
      )}

      {unit === "opd2" ? (
        <Opd2 />
      ) : (
        <>
          <h2 className="st-sum-title">ค่าปัจจุบันของ OPD 1</h2>
          <div className="st-summary">
            {summary.map(([icon, value, unit, label]) => (
              <div className="st-sum" key={label}>
                <span className="st-sum-ic">
                  <Ic name={icon} size={20} />
                </span>
                <div>
                  <div className="st-sum-val">
                    {value === "" ? "–" : value} {unit && <small>{unit}</small>}
                  </div>
                  <div className="st-sum-label">{label}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="st-cols">
            <div className="st-col">
              <section className="st-card">
                <div className="st-card-head">
                  <h2>
                    <Num n={1} />
                    ความจุต่อช่วง
                  </h2>
                  <span className="st-muted">ช่องเจาะเลือดเว้นว่าง = ไม่จำกัด</span>
                </div>
                <div className="st-sessions">
                  {[
                    ["AM", "ช่วงเช้า", "sun"],
                    ["PM", "ช่วงบ่าย", "sunset"],
                  ].map(([n, label, icon]) => (
                    <div className="st-session" key={n}>
                      <div className="st-session-head">
                        <span className="st-session-name">
                          <Ic name={icon} />
                          {label}
                        </span>
                        {ses(n).start && (
                          <span className="st-muted">เริ่ม {ses(n).start} น.</span>
                        )}
                      </div>
                      <label className="st-field">
                        เวลาเริ่ม
                        <TimeField
                          value={ses(n).start}
                          onChange={(v) => setSes(n, "start", v)}
                        />
                      </label>
                      <div className="st-pair">
                        <div className="st-field">
                          <label htmlFor={`cap-${n}`}>รับได้ (คน)</label>
                          <div className="st-stepper">
                            <button
                              type="button"
                              className="minus"
                              aria-label={`ลดจำนวน${label}`}
                              onClick={() => step(n, -1)}
                            >
                              <Ic name="minus" size={16} />
                            </button>
                            <input
                              id={`cap-${n}`}
                              type="number"
                              min="0"
                              value={ses(n).capacity}
                              onChange={(e) =>
                                setSes(n, "capacity", e.target.value)
                              }
                            />
                            <button
                              type="button"
                              className="plus"
                              aria-label={`เพิ่มจำนวน${label}`}
                              onClick={() => step(n, 1)}
                            >
                              <Ic name="plus" size={16} />
                            </button>
                          </div>
                        </div>
                        <label className="st-field">
                          เจาะเลือดสูงสุด
                          <input
                            className="st-input"
                            type="number"
                            min="0"
                            placeholder="ไม่จำกัด"
                            value={ses(n).blood_max ?? ""}
                            onChange={(e) => setSes(n, "blood_max", e.target.value)}
                          />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            <div className="st-col">
              <section className="st-card">
                <h2 className="st-h2-gap">
                  <Num n={2} />
                  กติกาการจอง
                </h2>
                <div className="st-rules">
                  <Rule
                    label="จำนวนวันที่แสดง"
                    unit="วัน"
                    hint="จำนวนวันที่ให้ผู้ป่วยเลือกได้"
                  >
                    <NumberField
                      min={1}
                      max={30}
                      value={c.days_shown}
                      onChange={(v) => setC({ ...c, days_shown: v })}
                    />
                  </Rule>
                  <Rule label="เวลาตัดรอบของแต่ละวัน" hint="ใช้เวลาเดียวกันทุกวัน">
                    <TimeField
                      bare
                      value={c.day_cutoff}
                      onChange={(v) => setC({ ...c, day_cutoff: v })}
                    />
                  </Rule>
                  <Rule label="จองล่วงหน้า" unit="วันทำการ" hint="นับเฉพาะวันทำการ">
                    <NumberField
                      min={0}
                      max={30}
                      value={c.min_lead_working_days}
                      onChange={(v) => setC({ ...c, min_lead_working_days: v })}
                    />
                  </Rule>
                  <Rule
                    label="กันที่นั่งระหว่างเลือก"
                    unit="นาที"
                    hint="ระหว่างผู้ป่วยกำลังกรอกข้อมูล"
                  >
                    <NumberField
                      min={1}
                      max={120}
                      value={c.hold_ttl_minutes}
                      onChange={(v) => setC({ ...c, hold_ttl_minutes: v })}
                    />
                  </Rule>
                </div>
              </section>
            </div>
          </div>

          <section className="st-card">
            <h2>
              <Num n={3} />
              ปรับเฉพาะวัน
            </h2>
            <p className="st-muted st-gap4 st-mb">
              ปิดรับจองบางวัน หรือเปลี่ยนจำนวนที่รับเฉพาะวันนั้น
              ช่องจำนวนที่เว้นว่างจะใช้ค่าปกติ
            </p>
            <div className="st-ov-form">
              <label className="st-field st-ov-day">
                วันที่
                <DateField
                  value={ov.date}
                  onChange={(v) => setOv({ ...ov, date: v })}
                />
              </label>
              <div className="st-field">
                วันนั้น
                <div className="st-ov-mode" role="radiogroup" aria-label="วันนั้น">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={!ov.closed}
                    className={!ov.closed ? "on" : ""}
                    onClick={() => setOv({ ...ov, closed: false })}
                  >
                    เปิดรับ
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={ov.closed}
                    className={"closed" + (ov.closed ? " on" : "")}
                    onClick={() => setOv({ ...ov, closed: true })}
                  >
                    <Ic name="lock" size={15} />
                    ปิดทั้งวัน
                  </button>
                </div>
              </div>
              {ov.closed ? (
                <div className="st-ov-closed">
                  <Ic name="info" size={16} />
                  ผู้ป่วยจะเลือกวันนี้ไม่ได้
                </div>
              ) : (
                <>
              <label className="st-field st-ov-cap">
                เช้า (คน)
                <input
                  className="st-input"
                  type="number"
                  min="0"
                  placeholder={`ปกติ ${am.capacity}`}
                  value={ov.am_capacity}
                  onChange={(e) => setOv({ ...ov, am_capacity: e.target.value })}
                />
              </label>
              <label className="st-field st-ov-cap">
                บ่าย (คน)
                <input
                  className="st-input"
                  type="number"
                  min="0"
                  placeholder={`ปกติ ${pm.capacity}`}
                  value={ov.pm_capacity}
                  onChange={(e) => setOv({ ...ov, pm_capacity: e.target.value })}
                />
              </label>
              <label className="st-field st-ov-cap">
                เจาะเลือดบ่าย
                <input
                  className="st-input"
                  type="number"
                  min="0"
                  placeholder={
                    pm.blood_max === "" || pm.blood_max == null
                      ? "ปกติ ไม่จำกัด"
                      : `ปกติ ${pm.blood_max}`
                  }
                  value={ov.pm_blood_max}
                  onChange={(e) => setOv({ ...ov, pm_blood_max: e.target.value })}
                />
              </label>
                </>
              )}
              <button
                type="button"
                className="st-btn primary"
                disabled={!ov.date}
                onClick={() =>
                  run(() =>
                    api("/admin/overrides", { method: "PUT", body: ov }),
                  )
                }
              >
                <Ic name="tick" size={18} />
                บันทึก
              </button>
            </div>
            {c.overrides.length ? (
              <ul className="st-ov-list">
                {c.overrides.map((o) => (
                  <li key={o.date}>
                    <span className="st-ov-date">
                      <b>
                        {fmt(o.date, {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </b>
                      <small>{dayName(o.date)}</small>
                    </span>
                    {o.closed ? (
                      <span className="st-tag closed">ปิดรับจอง</span>
                    ) : (
                      <span className="st-ov-vals">
                        <span>
                          เช้า <b>{o.am_capacity ?? "ปกติ"}</b>
                        </span>
                        <span>
                          บ่าย <b>{o.pm_capacity ?? "ปกติ"}</b>
                        </span>
                        <span>
                          เจาะเลือดบ่าย <b>{o.pm_blood_max ?? "ปกติ"}</b>
                        </span>
                      </span>
                    )}
                    <button
                      type="button"
                      className="st-del"
                      aria-label={`ลบ ${fmt(o.date, { day: "numeric", month: "short", year: "numeric" })}`}
                      onClick={() =>
                        run(() =>
                          api("/admin/overrides/" + o.date, {
                            method: "DELETE",
                          }),
                        )
                      }
                    >
                      <Ic name="close" size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty
                title="ยังไม่มีวันที่ปรับเฉพาะ"
                text="วันที่เพิ่มไว้จะแสดงเป็นรายการตรงนี้"
              />
            )}
          </section>

          <section className="st-card st-prep">
            <div className="st-prep-edit">
              <div>
                <h2>
                  <Num n={4} />
                  ข้อความการเตรียมตัวที่แสดงให้ผู้ป่วย
                </h2>
                <p className="st-muted st-gap4">
                  พิมพ์แก้แล้วดูผลทางขวาได้ทันที
                  ระบบเลือกข้อความให้ตามรายการตรวจของผู้ป่วยแต่ละคน
                </p>
              </div>
              {NOTES.map(([k, label]) => (
                <label className="st-field strong" key={k}>
                  {label}
                  <textarea
                    rows={2}
                    value={c.notes[k] || ""}
                    onChange={(e) =>
                      setC({ ...c, notes: { ...c.notes, [k]: e.target.value } })
                    }
                  />
                </label>
              ))}
            </div>

            <div className="st-preview">
              <div className="st-preview-head">
                <span className="st-preview-title">ตัวอย่างที่ผู้ป่วยเห็น</span>
                <div className="st-seg" role="group" aria-label="ช่วงเวลานัด">
                  {[
                    ["AM", "ช่วงเช้า"],
                    ["PM", "ช่วงบ่าย"],
                  ].map(([k, label]) => (
                    <button
                      type="button"
                      key={k}
                      aria-pressed={pv.slot === k}
                      onClick={() => setPv({ ...pv, slot: k })}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="st-toggles">
                <button
                  type="button"
                  className="st-toggle"
                  aria-pressed={pv.fast}
                  onClick={() => setPv({ ...pv, fast: !pv.fast })}
                >
                  {pv.fast && <Ic name="tick" size={16} />}มีงดอาหาร
                </button>
                <button
                  type="button"
                  className="st-toggle"
                  aria-pressed={pv.blood}
                  onClick={() => setPv({ ...pv, blood: !pv.blood })}
                >
                  {pv.blood && <Ic name="tick" size={16} />}มีเจาะเลือด
                </button>
              </div>
              <div className="st-phone">
                <div className="st-info">
                  <Ic name="info" size={24} className="st-info-ic" />
                  <div>
                    <div className="st-info-title">ก่อนมารับบริการ</div>
                    {items.map((t, i) => (
                      <p key={i}>{t}</p>
                    ))}
                    <p>{DOCUMENTS}</p>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function Num({ n }) {
  return (
    <span className="st-num" aria-hidden="true">
      {n}
    </span>
  );
}

// OPD 2 is not open: nothing to set yet. Static page.
function Opd2() {
  return (
    <>
      <section className="st-card st-closed">
        <span className="st-closed-tag">
          <i className="st-unit-dot" />
          สถานะ: ยังไม่เปิดให้บริการ
        </span>
        <h2>OPD 2 ยังไม่เปิดให้บริการ</h2>
        <p className="st-muted">
          ผู้ป่วยยังจองคิวของ OPD 2 ไม่ได้ และยังตั้งค่าความจุ กติกาการจอง
          หรือข้อความเตรียมตัวไม่ได้จนกว่าจะเปิดบริการ
        </p>
      </section>
      <div className="st-locked">
        {[
          "ความจุต่อช่วง",
          "กติกาการจอง",
          "ปรับเฉพาะวัน",
          "ข้อความการเตรียมตัว",
        ].map((t, i) => (
          <div className="st-locked-card" key={t}>
            <Num n={i + 1} />
            <div>
              <b>{t}</b>
              <span className="st-muted">ตั้งค่าได้เมื่อเปิดบริการ</span>
            </div>
            <Ic name="lock" size={20} />
          </div>
        ))}
      </div>
    </>
  );
}

function Rule({ label, unit, hint, children }) {
  return (
    <label className="st-field">
      {label}
      <span className="st-unit">
        {children}
        {unit && <span>{unit}</span>}
      </span>
      <span className="st-hint">{hint}</span>
    </label>
  );
}

function Empty({ title, text }) {
  return (
    <div className="st-empty">
      <span className="st-empty-ic">
        <Ic name="bookings" />
      </span>
      <div>
        <div className="st-empty-title">{title}</div>
        <div className="st-muted">{text}</div>
      </div>
    </div>
  );
}
