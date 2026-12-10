import React, { useCallback, useEffect, useState } from "react";
import { api, imageUrl, SESSION, STATUS, thShort } from "./api.js";

// Staff page. Spec: specs/checkup_system.md ("หน้าแอดมิน")
export default function Admin() {
  const [admin, setAdmin] = useState(undefined);      // undefined = loading, null = logged out
  const [tab, setTab] = useState("bookings");

  useEffect(() => { api("/admin/me").then(setAdmin).catch(() => setAdmin(null)); }, []);
  if (admin === undefined) return <div className="admin"><p className="muted">กำลังโหลด…</p></div>;
  if (!admin) return <Login onDone={setAdmin} />;

  const tabs = [["bookings", "รายการจอง"], ["medhis", "งานยกเลิกใน MEDHIS"], ["seats", "ที่นั่ง"], ["settings", "ตั้งค่า"]];
  return (
    <div className="admin">
      <header className="admin-bar">
        <strong>ตรวจสุขภาพ · หน้าเจ้าหน้าที่</strong>
        <nav>{tabs.map(([k, label]) => (
          <button key={k} className={"tab" + (tab === k ? " on" : "")} onClick={() => setTab(k)}>{label}</button>))}
        </nav>
        <span className="who">{admin.username}{" "}
          <button className="link" onClick={async () => { await api("/admin/logout", { method: "POST" }); setAdmin(null); }}>ออกจากระบบ</button>
        </span>
      </header>
      <main className="admin-main">
        {tab === "bookings" && <Bookings />}
        {tab === "medhis" && <MedhisTasks />}
        {tab === "seats" && <Seats />}
        {tab === "settings" && <Settings />}
      </main>
    </div>
  );
}

function Login({ onDone }) {
  const [f, setF] = useState({ username: "", password: "" });
  const [error, setError] = useState("");
  async function submit(e) {
    e.preventDefault(); setError("");
    try { onDone(await api("/admin/login", { method: "POST", body: f })); } catch (err) { setError(err.message); }
  }
  return (
    <div className="admin center">
      <form className="card login stack" onSubmit={submit}>
        <h2>เข้าสู่ระบบเจ้าหน้าที่</h2>
        <label className="field"><span>ชื่อผู้ใช้</span>
          <input value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} autoComplete="username" required /></label>
        <label className="field"><span>รหัสผ่าน</span>
          <input type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete="current-password" required /></label>
        {error && <div className="alert error">{error}</div>}
        <button className="btn primary">เข้าสู่ระบบ</button>
      </form>
    </div>
  );
}

function useList(path) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const load = useCallback(() => api(path).then((r) => { setRows(r); setError(""); }).catch((e) => setError(e.message)), [path]);
  useEffect(() => { setRows(null); load(); }, [load]);
  return { rows, error, load };
}

function Bookings() {
  const [status, setStatus] = useState("pending_staff");
  const { rows, error, load } = useList("/admin/bookings" + (status ? "?status=" + status : ""));
  const [open, setOpen] = useState(null);
  const filters = [["pending_staff", "รอเจ้าหน้าที่"], ["confirmed", "ยืนยันแล้ว"], ["canceled", "ยกเลิก"], ["", "ทั้งหมด"]];

  return (
    <div className="split">
      <section>
        <div className="chips">{filters.map(([k, label]) => (
          <button key={k} className={"chip" + (status === k ? " on" : "")} onClick={() => { setStatus(k); setOpen(null); }}>{label}</button>))}
        </div>
        {error && <div className="alert error">{error}</div>}
        {rows && !rows.length && <p className="muted">ไม่มีรายการ</p>}
        {rows && rows.length > 0 && (
          <table className="grid">
            <thead><tr><th>วันนัด</th><th>ช่วง</th><th>ผู้ป่วย</th><th>เบอร์โทร</th><th>แพ็กเกจ</th><th>สถานะ</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id} className={open === r.id ? "sel" : ""} onClick={() => setOpen(r.id)}>
                <td>{thShort(r.date)}</td><td>{SESSION[r.session]}</td><td>{r.patient.display_name || "-"}</td>
                <td>{r.patient.phone || "-"}</td><td>{r.packages.join(", ")}</td>
                <td><span className={"badge " + r.status}>{STATUS[r.status]}</span></td>
              </tr>))}
            </tbody>
          </table>
        )}
      </section>
      {open && <Detail id={open} onChanged={load} />}
    </div>
  );
}

function Detail({ id, onChanged }) {
  const [b, setB] = useState(null);
  const [slip, setSlip] = useState(null);
  const [file, setFile] = useState(null);
  const [hn, setHn] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api("/admin/bookings/" + id);
      setB(d); setHn(d.patient.hn || ""); setError("");
      setSlip(d.has_slip ? await imageUrl(`/admin/bookings/${id}/slip`) : null);
    } catch (e) { setError(e.message); }
  }, [id]);
  useEffect(() => { setB(null); setFile(null); load(); }, [load]);

  async function confirm(e) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const form = new FormData();
      form.append("slip", file); form.append("hn", hn);
      await api(`/admin/bookings/${id}/confirm`, { method: "POST", form });
      await load(); onChanged();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  if (!b) return <aside className="detail">{error ? <div className="alert error">{error}</div> : <p className="muted">กำลังโหลด…</p>}</aside>;
  return (
    <aside className="detail stack">
      <h3>{b.patient.display_name || "-"}</h3>
      <dl className="kv">
        <dt>วันนัด</dt><dd>{thShort(b.date)} · {SESSION[b.session]} {b.session_start} น.</dd>
        <dt>สถานะ</dt><dd><span className={"badge " + b.status}>{STATUS[b.status]}</span></dd>
        <dt>ยืนยันตัวตนด้วย</dt><dd>{b.patient.identity_method === "hn" ? "เลข HN (ผู้ป่วยกรอกเอง ยังไม่ได้ตรวจกับ MEDHIS)" : "ชื่อ เบอร์โทร เลขบัตร"}</dd>
        <dt>HN</dt><dd>{b.patient.hn || "ยังไม่มี"}</dd>
        <dt>ชื่อ-นามสกุล</dt><dd>{b.patient.full_name || "-"}</dd>
        <dt>เบอร์โทร</dt><dd>{b.patient.phone || "-"}</dd>
        <dt>เลขบัตรประชาชน</dt><dd className="mono">{b.patient.national_id || "-"}</dd>
        <dt>แพ็กเกจ</dt><dd>{b.packages.join(", ")}</dd>
        <dt>ลักษณะ</dt><dd>{b.needs_fasting ? "งดอาหาร" : "ไม่งดอาหาร"} · {b.needs_blood ? "เจาะเลือด" : "ไม่เจาะเลือด"}</dd>
        <dt>จองเมื่อ</dt><dd>{b.created_at.replace("T", " ")}</dd>
        {b.status === "canceled" && <><dt>ยกเลิกเมื่อ</dt><dd>{(b.canceled_at || "").replace("T", " ")} ({b.cancel_reason || "ไม่ระบุเหตุผล"})</dd></>}
      </dl>
      <details><summary>รายการตรวจ {b.items.length} รายการ</summary>
        <ul className="items">{b.items.map((i) => <li key={i.code}>{i.name}</li>)}</ul></details>
      {b.status === "pending_staff" && (
        <form className="card soft stack" onSubmit={confirm}>
          <h3>ทำนัดลง MEDHIS แล้วส่งใบนัด</h3>
          <label className="field"><span>HN (ถ้ามี)</span><input value={hn} onChange={(e) => setHn(e.target.value)} /></label>
          <label className="field"><span>ไฟล์ใบนัด (JPEG หรือ PNG)</span>
            <input type="file" accept="image/jpeg,image/png" onChange={(e) => setFile(e.target.files[0] || null)} required /></label>
          {error && <div className="alert error">{error}</div>}
          <button className="btn primary" disabled={busy || !file}>{busy ? "กำลังส่ง…" : "ยืนยันนัดและส่งใบนัด"}</button>
        </form>
      )}
      {slip && <div><h3>ใบนัดที่ส่งแล้ว</h3><img className="slip" src={slip} alt="ใบนัด" /></div>}
    </aside>
  );
}

function MedhisTasks() {
  const { rows, error, load } = useList("/admin/bookings?status=medhis_cancel");
  async function done(id) { await api(`/admin/bookings/${id}/medhis-canceled`, { method: "POST" }); load(); }
  return (
    <section>
      <p className="muted">นัดที่ผู้ป่วยยกเลิกหลังจากเจ้าหน้าที่ทำนัดลง MEDHIS ไปแล้ว ต้องไปยกเลิกใน MEDHIS ด้วย</p>
      {error && <div className="alert error">{error}</div>}
      {rows && !rows.length && <p className="muted">ไม่มีงานค้าง</p>}
      {rows && rows.length > 0 && (
        <table className="grid">
          <thead><tr><th>วันนัดเดิม</th><th>ช่วง</th><th>ผู้ป่วย</th><th>HN</th><th>ยกเลิกเมื่อ</th><th>เหตุผล</th><th></th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}>
              <td>{thShort(r.date)}</td><td>{SESSION[r.session]}</td><td>{r.patient.display_name || "-"}</td><td>{r.patient.hn || "-"}</td>
              <td>{(r.canceled_at || "").replace("T", " ")}</td><td>{r.cancel_reason || "ไม่ระบุ"}</td>
              <td><button className="btn small" onClick={() => done(r.id)}>ยกเลิกใน MEDHIS แล้ว</button></td>
            </tr>))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function Seats() {
  const { rows, error } = useList("/admin/occupancy");
  const cell = (s) => `${s.booked}${s.held ? ` (+${s.held} กำลังเลือก)` : ""} / ${s.capacity}`;
  return (
    <section>
      <p className="muted">จำนวนที่จองแล้วต่อความจุ ของ 10 วันทำการถัดไป</p>
      {error && <div className="alert error">{error}</div>}
      {rows && (
        <table className="grid">
          <thead><tr><th>วัน</th><th>เช้า</th><th>บ่าย</th><th>เจาะเลือดช่วงบ่าย</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.date}><td>{thShort(r.date)}</td><td>{cell(r.AM)}</td><td>{cell(r.PM)}</td>
              <td>{r.PM.blood}{r.PM.blood_max != null ? ` / ${r.PM.blood_max}` : ""}</td></tr>))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function Settings() {
  const [c, setC] = useState(null);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [ov, setOv] = useState({ date: "", closed: false, am_capacity: "", pm_capacity: "", pm_blood_max: "" });

  useEffect(() => { api("/admin/config").then(setC).catch((e) => setError(e.message)); }, []);
  if (!c) return error ? <div className="alert error">{error}</div> : <p className="muted">กำลังโหลด…</p>;

  const ses = (name) => c.sessions.find((s) => s.name === name);
  const setSes = (name, k, v) => setC({ ...c, sessions: c.sessions.map((s) => (s.name === name ? { ...s, [k]: v } : s)) });
  const run = async (fn, okMsg) => {
    setError(""); setMsg("");
    try { setC(await fn()); setMsg(okMsg); } catch (e) { setError(e.message); }
  };
  const save = () => run(() => api("/admin/config", { method: "PUT", body: {
    sessions: c.sessions, days_shown: c.days_shown, day_cutoff: c.day_cutoff,
    min_lead_working_days: c.min_lead_working_days, hold_ttl_minutes: c.hold_ttl_minutes,
    notes: c.notes } }), "บันทึกแล้ว");
  // The holiday list saves on its own (add / delete / rename) and leaves unsaved edits above untouched.
  const saveHolidays = async (holidays, holiday_names, okMsg) => {
    setError(""); setMsg("");
    try {
      const r = await api("/admin/config", { method: "PUT", body: { holidays, holiday_names } });
      setC((prev) => ({ ...prev, holidays: r.holidays, holiday_names: r.holiday_names, holiday_sources: r.holiday_sources }));
      setMsg(okMsg);
    } catch (e) { setError(e.message); }
  };

  return (
    <section className="settings stack">
      <div className="card">
        <h3>ความจุต่อช่วง</h3>
        <table className="grid compact">
          <thead><tr><th>ช่วง</th><th>เวลาเริ่ม</th><th>รับได้ (คน)</th><th>เจาะเลือดได้ไม่เกิน (เว้นว่าง = ไม่จำกัด)</th></tr></thead>
          <tbody>{["AM", "PM"].map((n) => (
            <tr key={n}><td>{SESSION[n]}</td>
              <td><input type="time" value={ses(n).start} onChange={(e) => setSes(n, "start", e.target.value)} /></td>
              <td><input type="number" min="0" value={ses(n).capacity} onChange={(e) => setSes(n, "capacity", e.target.value)} /></td>
              <td><input type="number" min="0" value={ses(n).blood_max ?? ""} onChange={(e) => setSes(n, "blood_max", e.target.value)} /></td>
            </tr>))}
          </tbody>
        </table>
      </div>
      <div className="card form-grid">
        <h3>กติกาการจอง</h3>
        <label className="field"><span>จำนวนวันที่แสดง</span>
          <input type="number" min="1" value={c.days_shown} onChange={(e) => setC({ ...c, days_shown: e.target.value })} /></label>
        <label className="field"><span>เวลาตัดรอบของแต่ละวัน</span>
          <input type="time" value={c.day_cutoff} onChange={(e) => setC({ ...c, day_cutoff: e.target.value })} /></label>
        <label className="field"><span>จองล่วงหน้า (วันทำการ)</span>
          <input type="number" min="0" value={c.min_lead_working_days} onChange={(e) => setC({ ...c, min_lead_working_days: e.target.value })} /></label>
        <label className="field"><span>กันที่นั่งระหว่างเลือก (นาที)</span>
          <input type="number" min="1" value={c.hold_ttl_minutes} onChange={(e) => setC({ ...c, hold_ttl_minutes: e.target.value })} /></label>
      </div>
      <div className="card stack">
        <h3>ข้อความการเตรียมตัวที่แสดงให้ผู้ป่วย</h3>
        {[["fasting", "เมื่อต้องงดอาหาร"], ["blood", "เมื่อมีเจาะเลือด"], ["pm_blood", "เจาะเลือดช่วงบ่าย (เวลามาถึง)"]].map(([k, label]) => (
          <label className="field" key={k}><span>{label}</span>
            <input value={c.notes[k] || ""} onChange={(e) => setC({ ...c, notes: { ...c.notes, [k]: e.target.value } })} /></label>))}
      </div>
      <button className="btn primary fit" onClick={save}>บันทึกการตั้งค่า</button>
      {error && <div className="alert error">{error}</div>}
      {msg && <div className="alert info">{msg}</div>}

      <Holidays days={c.holidays} names={c.holiday_names || {}} sources={c.holiday_sources || {}}
        auto={c.holiday_auto} onSave={saveHolidays} />

      <div className="card stack">
        <h3>ปรับเฉพาะวัน</h3>
        <p className="muted">ปิดรับจองบางวัน หรือเปลี่ยนความจุเฉพาะวันนั้น (เว้นว่าง = ใช้ค่าปกติ)</p>
        {c.overrides.length > 0 && (
          <table className="grid compact">
            <thead><tr><th>วัน</th><th>ปิด</th><th>เช้า</th><th>บ่าย</th><th>เจาะเลือดบ่าย</th><th></th></tr></thead>
            <tbody>{c.overrides.map((o) => (
              <tr key={o.date}><td>{thShort(o.date)}</td><td>{o.closed ? "ปิด" : "-"}</td><td>{o.am_capacity ?? "-"}</td>
                <td>{o.pm_capacity ?? "-"}</td><td>{o.pm_blood_max ?? "-"}</td>
                <td><button className="link" onClick={() => run(() => api("/admin/overrides/" + o.date, { method: "DELETE" }), "ลบแล้ว")}>ลบ</button></td></tr>))}
            </tbody>
          </table>
        )}
        <div className="row">
          <input type="date" value={ov.date} onChange={(e) => setOv({ ...ov, date: e.target.value })} aria-label="วันที่" />
          <label className="check"><input type="checkbox" checked={ov.closed} onChange={(e) => setOv({ ...ov, closed: e.target.checked })} /><span>ปิดวันนี้</span></label>
          <input type="number" min="0" placeholder="เช้า" value={ov.am_capacity} onChange={(e) => setOv({ ...ov, am_capacity: e.target.value })} />
          <input type="number" min="0" placeholder="บ่าย" value={ov.pm_capacity} onChange={(e) => setOv({ ...ov, pm_capacity: e.target.value })} />
          <input type="number" min="0" placeholder="เจาะเลือดบ่าย" value={ov.pm_blood_max} onChange={(e) => setOv({ ...ov, pm_blood_max: e.target.value })} />
          <button className="btn small" disabled={!ov.date} onClick={() => run(() => api("/admin/overrides", { method: "PUT", body: ov }), "บันทึกแล้ว")}>เพิ่ม/แก้ไข</button>
        </div>
      </div>
    </section>
  );
}

// Public holidays: the system fills in Thai government holidays for this year and next year (and never
// puts back a date staff deleted); staff add, rename, delete.
function Holidays({ days, names, sources, auto, onSave }) {
  const [past, setPast] = useState(false);
  const [add, setAdd] = useState({ date: "", name: "" });
  const [edit, setEdit] = useState({});                 // date -> name being typed
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const shown = days.filter((d) => past || d >= today);
  const year = (d) => Number(d.slice(0, 4)) + 543;

  const remove = (d) => onSave(days.filter((x) => x !== d), names, "ลบวันหยุดแล้ว");
  const rename = (d) => {
    const v = (edit[d] ?? "").trim();
    setEdit(({ [d]: _, ...rest }) => rest);
    if (v !== (names[d] || "")) onSave(days, { ...names, [d]: v }, "แก้ชื่อวันหยุดแล้ว");
  };
  const addOne = async () => {
    await onSave([...days, add.date], { ...names, [add.date]: add.name.trim() || names[add.date] || "" }, "เพิ่มวันหยุดแล้ว");
    setAdd({ date: "", name: "" });
  };

  return (
    <div className="card stack">
      <h3>วันหยุดนักขัตฤกษ์</h3>
      <p className="muted">วันในรายการนี้ปิดรับจอง (เสาร์-อาทิตย์ปิดอยู่แล้ว ไม่ต้องใส่) เพิ่ม ลบ หรือแก้ชื่อได้ที่นี่
        วันที่ลบแล้วระบบจะไม่ใส่กลับมาเอง</p>
      {auto && (auto.enabled
        ? <div className="alert info">ระบบเติมวันหยุดราชการของปี {auto.years.map((y) => y + 543).join(" และ ")} ให้อัตโนมัติ
            และจะเติมปีถัดไปเองเมื่อขึ้นปีใหม่ วันหยุดพิเศษที่ ครม. ประกาศภายหลัง วันพืชมงคลของปีหน้า
            และวันที่โรงพยาบาลหยุดเอง ต้องเพิ่มเองที่นี่</div>
        : <div className="alert error">ระบบเติมวันหยุดอัตโนมัติไม่ได้ (ยังไม่ได้ติดตั้งไลบรารี holidays บนเซิร์ฟเวอร์)
            ต้องเพิ่มวันหยุดของปีถัดไปเอง</div>)}
      <label className="check"><input type="checkbox" checked={past} onChange={(e) => setPast(e.target.checked)} />
        <span>แสดงวันที่ผ่านมาแล้วด้วย (ทั้งหมด {days.length} วัน)</span></label>
      <div className="scroll">
        <table className="grid compact">
          <thead><tr><th>วัน</th><th>ปี</th><th>ชื่อวันหยุด</th><th>ที่มา</th><th></th></tr></thead>
          <tbody>
            {shown.map((d) => (
              <tr key={d} className={d < today ? "dim" : ""}>
                <td>{thShort(d)}</td><td>{year(d)}</td>
                <td><input className="wide-input" aria-label={"ชื่อวันหยุด " + d} value={edit[d] ?? names[d] ?? ""}
                  onChange={(e) => setEdit({ ...edit, [d]: e.target.value })} onBlur={() => d in edit && rename(d)} /></td>
                <td className="nowrap">{sources[d] === "staff" ? "เจ้าหน้าที่เพิ่ม" : "ระบบเติม"}</td>
                <td><button className="link" onClick={() => remove(d)}>ลบ</button></td>
              </tr>))}
            {shown.length === 0 && <tr><td colSpan="5" className="muted">ไม่มีวันหยุดในรายการ</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="row">
        <input type="date" value={add.date} onChange={(e) => setAdd({ ...add, date: e.target.value })} aria-label="วันที่หยุด" />
        <input className="grow" placeholder="ชื่อวันหยุด (ไม่ใส่ก็ได้)" value={add.name} onChange={(e) => setAdd({ ...add, name: e.target.value })} />
        <button className="btn small" disabled={!add.date || days.includes(add.date)} onClick={addOne}>เพิ่มวันหยุด</button>
      </div>
    </div>
  );
}
