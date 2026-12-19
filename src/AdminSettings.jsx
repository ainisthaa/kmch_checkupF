import React, { useEffect, useState } from "react";
import { api } from "./api.js";
import Ic from "./staffIcons.jsx";
import "./adminsettings.css";

// Staff "ตั้งค่า" tab. Calls: GET /admin/config, PUT /admin/config, PUT /admin/overrides,
// DELETE /admin/overrides/:date.
// Saved at once: the holiday list (each add / delete / rename) and the per-day overrides.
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

export default function AdminSettings() {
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
  // The holiday list saves on its own (add / delete / rename) and leaves unsaved edits elsewhere untouched.
  const saveHolidays = async (holidays, holiday_names, okMsg) => {
    setError("");
    setMsg("");
    try {
      const r = await api("/admin/config", {
        method: "PUT",
        body: { holidays, holiday_names },
      });
      setC((prev) => ({
        ...prev,
        holidays: r.holidays,
        holiday_names: r.holiday_names,
        holiday_sources: r.holiday_sources,
      }));
      setMsg(okMsg);
    } catch (e) {
      setError(e.message);
    }
  };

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
          <h1>ตั้งค่าระบบจอง</h1>
          <p className="st-sub">
            ความจุแต่ละช่วง กติกาการจอง วันหยุด
            และข้อความที่ผู้ป่วยจะเห็นตอนจองคิว
          </p>
        </div>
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
              <h2>ความจุต่อช่วง</h2>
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
                    <input
                      className="st-input"
                      type="time"
                      value={ses(n).start}
                      onChange={(e) => setSes(n, "start", e.target.value)}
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

          <Holidays
            days={c.holidays}
            names={c.holiday_names || {}}
            sources={c.holiday_sources || {}}
            auto={c.holiday_auto}
            onSave={saveHolidays}
          />
        </div>

        <div className="st-col">
          <section className="st-card">
            <h2 className="st-h2-gap">กติกาการจอง</h2>
            <div className="st-rules">
              <Rule
                label="จำนวนวันที่แสดง"
                unit="วัน"
                hint="จำนวนวันที่ให้ผู้ป่วยเลือกได้"
              >
                <input
                  type="number"
                  min="1"
                  value={c.days_shown}
                  onChange={(e) => setC({ ...c, days_shown: e.target.value })}
                />
              </Rule>
              <Rule label="เวลาตัดรอบของแต่ละวัน" hint="ใช้เวลาเดียวกันทุกวัน">
                <input
                  type="time"
                  value={c.day_cutoff}
                  onChange={(e) => setC({ ...c, day_cutoff: e.target.value })}
                />
              </Rule>
              <Rule label="จองล่วงหน้า" unit="วันทำการ" hint="นับเฉพาะวันทำการ">
                <input
                  type="number"
                  min="0"
                  value={c.min_lead_working_days}
                  onChange={(e) =>
                    setC({ ...c, min_lead_working_days: e.target.value })
                  }
                />
              </Rule>
              <Rule
                label="กันที่นั่งระหว่างเลือก"
                unit="นาที"
                hint="ระหว่างผู้ป่วยกำลังกรอกข้อมูล"
              >
                <input
                  type="number"
                  min="1"
                  value={c.hold_ttl_minutes}
                  onChange={(e) =>
                    setC({ ...c, hold_ttl_minutes: e.target.value })
                  }
                />
              </Rule>
            </div>
          </section>

          <section className="st-card">
            <h2>ปรับเฉพาะวัน</h2>
            <p className="st-muted st-gap4 st-mb">
              ปิดรับจองบางวัน หรือเปลี่ยนความจุเฉพาะวันนั้น
              ช่องที่เว้นว่างจะใช้ค่าปกติ
            </p>
            <div className="st-ov-form">
              <label className="st-field">
                วันที่
                <input
                  className="st-input"
                  type="date"
                  value={ov.date}
                  onChange={(e) => setOv({ ...ov, date: e.target.value })}
                />
              </label>
              <label className="st-check">
                <input
                  type="checkbox"
                  checked={ov.closed}
                  onChange={(e) => setOv({ ...ov, closed: e.target.checked })}
                />
                ปิดวันนี้
              </label>
              <label className="st-field">
                เช้า (คน)
                <input
                  className="st-input"
                  type="number"
                  min="0"
                  placeholder={`ปกติ ${am.capacity}`}
                  value={ov.am_capacity}
                  onChange={(e) =>
                    setOv({ ...ov, am_capacity: e.target.value })
                  }
                />
              </label>
              <label className="st-field">
                บ่าย (คน)
                <input
                  className="st-input"
                  type="number"
                  min="0"
                  placeholder={`ปกติ ${pm.capacity}`}
                  value={ov.pm_capacity}
                  onChange={(e) =>
                    setOv({ ...ov, pm_capacity: e.target.value })
                  }
                />
              </label>
              <label className="st-field">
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
                  onChange={(e) =>
                    setOv({ ...ov, pm_blood_max: e.target.value })
                  }
                />
              </label>
              <button
                type="button"
                className="st-btn outline"
                disabled={!ov.date}
                onClick={() =>
                  run(() =>
                    api("/admin/overrides", { method: "PUT", body: ov }),
                  )
                }
              >
                เพิ่ม / แก้ไข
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
        </div>
      </div>

      <section className="st-card st-prep">
        <div className="st-prep-edit">
          <div>
            <h2>ข้อความการเตรียมตัวที่แสดงให้ผู้ป่วย</h2>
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
    </div>
  );
}

// Public holidays: the system fills in Thai government holidays for this year and next year (and never
// puts back a date staff deleted); staff add, rename, delete. Each change is saved right away.
function Holidays({ days, names, sources, auto, onSave }) {
  const [past, setPast] = useState(false);
  const [add, setAdd] = useState({ date: "", name: "" });
  const [edit, setEdit] = useState({}); // date -> name being typed
  const today = new Date().toLocaleDateString("sv-SE");
  const shown = [...days].sort().filter((d) => past || d >= today);

  const remove = (d) =>
    onSave(
      days.filter((x) => x !== d),
      names,
      "ลบวันหยุดแล้ว",
    );
  const rename = (d) => {
    const v = (edit[d] ?? "").trim();
    setEdit(({ [d]: _, ...rest }) => rest);
    if (v !== (names[d] || ""))
      onSave(days, { ...names, [d]: v }, "แก้ชื่อวันหยุดแล้ว");
  };
  const addOne = async () => {
    await onSave(
      [...days, add.date],
      { ...names, [add.date]: add.name.trim() || names[add.date] || "" },
      "เพิ่มวันหยุดแล้ว",
    );
    setAdd({ date: "", name: "" });
  };

  return (
    <section className="st-card">
      <h2>วันหยุดนักขัตฤกษ์</h2>
      <p className="st-muted st-gap4 st-mb">
        วันในรายการนี้ปิดรับจอง (เสาร์-อาทิตย์ปิดอยู่แล้ว ไม่ต้องใส่) เพิ่ม ลบ
        หรือแก้ชื่อได้ที่นี่ บันทึกทันที วันที่ลบแล้วระบบจะไม่ใส่กลับมาเอง
      </p>
      {auto &&
        (auto.enabled ? (
          <div className="st-alert ok st-mb">
            ระบบเติมวันหยุดราชการของปี{" "}
            {auto.years.map((y) => y + 543).join(" และ ")} ให้อัตโนมัติ
            และจะเติมปีถัดไปเองเมื่อขึ้นปีใหม่ วันหยุดพิเศษที่ ครม.
            ประกาศภายหลัง วันพืชมงคลของปีหน้า และวันที่โรงพยาบาลหยุดเอง
            ต้องเพิ่มเองที่นี่
          </div>
        ) : (
          <div className="st-alert error st-mb">
            ระบบเติมวันหยุดอัตโนมัติไม่ได้ (ยังไม่ได้ติดตั้งไลบรารี holidays
            บนเซิร์ฟเวอร์) ต้องเพิ่มวันหยุดของปีถัดไปเอง
          </div>
        ))}

      <div className="st-hol-add">
        <label htmlFor="st-hol-add" className="st-sr">
          เลือกวันหยุดที่จะเพิ่ม
        </label>
        <input
          id="st-hol-add"
          className="st-input"
          type="date"
          value={add.date}
          onChange={(e) => setAdd({ ...add, date: e.target.value })}
        />
        <input
          className="st-input"
          placeholder="ชื่อวันหยุด (ไม่ใส่ก็ได้)"
          aria-label="ชื่อวันหยุด"
          value={add.name}
          onChange={(e) => setAdd({ ...add, name: e.target.value })}
        />
        <button
          type="button"
          className="st-btn outline"
          disabled={!add.date || days.includes(add.date)}
          onClick={addOne}
        >
          <Ic name="plus" size={16} />
          เพิ่ม
        </button>
      </div>

      <label className="st-check st-hol-past">
        <input
          type="checkbox"
          checked={past}
          onChange={(e) => setPast(e.target.checked)}
        />
        แสดงวันที่ผ่านมาแล้วด้วย (ทั้งหมด {days.length} วัน)
      </label>

      {shown.length ? (
        <ul className="st-hol-list">
          {shown.map((d) => (
            <li key={d} className={d < today ? "dim" : ""}>
              <span className="st-ov-date">
                <b>
                  {fmt(d, { day: "numeric", month: "short", year: "numeric" })}
                </b>
                <small>{dayName(d)}</small>
              </span>
              <input
                className="st-input"
                aria-label={"ชื่อวันหยุด " + d}
                placeholder="ไม่มีชื่อ"
                value={edit[d] ?? names[d] ?? ""}
                onChange={(e) => setEdit({ ...edit, [d]: e.target.value })}
                onBlur={() => d in edit && rename(d)}
              />
              <span className="st-hol-src">
                {sources[d] === "staff" ? "เจ้าหน้าที่เพิ่ม" : "ระบบเติม"}
              </span>
              <button
                type="button"
                className="st-del"
                aria-label={"ลบ " + d}
                onClick={() => remove(d)}
              >
                <Ic name="close" size={14} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <Empty title="ยังไม่มีวันหยุด" text="เลือกวันที่ด้านบนแล้วกดเพิ่ม" />
      )}
    </section>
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
