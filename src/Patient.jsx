import React, { useCallback, useEffect, useState } from "react";
import { api, imageUrl, resetUid, SESSION, STATUS, thDate, thShort } from "./api.js";

// Patient mini app ("โปรแกรมตรวจสุขภาพ"). Flow: specs/checkup_end_to_end_flow.md
export default function Patient() {
  const [me, setMe] = useState(null);
  const [view, setView] = useState("home");     // home | days
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try { setMe(await api("/me")); setError(""); } catch (e) { setError(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="phone">
      <header className="appbar">
        <div className="appbar-title">โปรแกรมตรวจสุขภาพ</div>
        <div className="appbar-sub">โรงพยาบาลพระจอมเกล้าเจ้าคุณทหาร</div>
      </header>
      <main className="content">
        {error && <div className="alert error">{error}</div>}
        {!me && !error && <p className="muted">กำลังโหลด…</p>}
        {me && !me.registered && <ConsentForm onDone={load} />}
        {me && me.registered && view === "home" && <Home me={me} reload={load} goDays={() => setView("days")} />}
        {me && me.registered && view === "days" && <DayPicker onBack={() => setView("home")} onBooked={() => { setView("home"); load(); }} />}
      </main>
      <footer className="demo-bar">
        โหมดสาธิต: ยังไม่เชื่อม LINE ·{" "}
        <button className="link" onClick={() => { resetUid(); window.location.reload(); }}>เริ่มเป็นผู้ใช้ใหม่</button>
      </footer>
    </div>
  );
}

function ConsentForm({ onDone }) {
  const [f, setF] = useState({ full_name: "", phone: "", national_id: "", consent: false });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError("");
    try { await api("/register", { method: "POST", body: f }); await onDone(); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="stack">
      <h2>ก่อนเริ่มแบบคัดกรองสุขภาพ</h2>
      <div className="card">
        <h3>การเก็บและใช้ข้อมูลส่วนบุคคล</h3>
        <p>โรงพยาบาลขอเก็บ ชื่อ-นามสกุล เบอร์โทร และเลขบัตรประชาชน เพื่อใช้ทำนัดตรวจสุขภาพและติดต่อกลับเรื่องนัดของท่านเท่านั้น</p>
        <p className="muted">เลขบัตรประชาชนถูกเข้ารหัสก่อนบันทึก และเว็บแบบคัดกรองจะไม่ได้รับข้อมูลระบุตัวตนของท่าน</p>
        <label className="check">
          <input type="checkbox" checked={f.consent} onChange={set("consent")} />
          <span>ข้าพเจ้ายินยอมให้เก็บและใช้ข้อมูลตามวัตถุประสงค์ข้างต้น</span>
        </label>
      </div>
      <label className="field"><span>ชื่อ-นามสกุล</span>
        <input value={f.full_name} onChange={set("full_name")} autoComplete="name" required /></label>
      <label className="field"><span>เบอร์โทร</span>
        <input value={f.phone} onChange={set("phone")} inputMode="numeric" placeholder="08xxxxxxxx" required /></label>
      <label className="field"><span>เลขบัตรประชาชน 13 หลัก</span>
        <input value={f.national_id} onChange={set("national_id")} inputMode="numeric" maxLength={17} required /></label>
      {error && <div className="alert error">{error}</div>}
      <button className="btn primary" disabled={busy || !f.consent}>{busy ? "กำลังบันทึก…" : "ยินยอมและไปต่อ"}</button>
    </form>
  );
}

function Home({ me, reload, goDays }) {
  const [data, setData] = useState(null);
  const [pk, setPk] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [b, p] = await Promise.all([api("/my/booking"), api("/my/packages")]);
      setData(b); setPk(p);
    } catch (e) { setError(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function newScreening() {
    try {
      const r = await api("/screening/session", { method: "POST" });
      window.location.hash = "#/screening?token=" + encodeURIComponent(r.screening_token);
    } catch (e) { setError(e.message); }
  }

  if (error) return <div className="alert error">{error}</div>;
  if (!data || !pk) return <p className="muted">กำลังโหลด…</p>;

  if (data.booking) {
    return <BookingCard b={data.booking} reasons={data.cancel_reasons}
      onChanged={async (again) => { await load(); await reload(); if (again) goDays(); }} />;
  }
  if (!pk.packages.length) {
    return (
      <div className="stack">
        <h2>สวัสดี คุณ{me.full_name}</h2>
        <div className="card">
          <h3>ยังไม่มีแพ็กเกจที่เลือกไว้</h3>
          <p>ทำแบบคัดกรองสุขภาพเพื่อเลือกแพ็กเกจที่เหมาะกับท่าน เมื่อทำเสร็จให้กลับมาที่หน้านี้</p>
        </div>
        <button className="btn primary" onClick={newScreening}>แบบคัดกรองสุขภาพ</button>
      </div>
    );
  }
  return (
    <div className="stack">
      <h2>แพ็กเกจที่ท่านเลือกไว้</h2>
      {data.last_canceled && (
        <div className="alert info">ยกเลิกนัด{thDate(data.last_canceled.date)}แล้ว เลือกวันใหม่ได้เลย</div>
      )}
      {pk.packages.map((p) => (
        <div className="card" key={p.code}>
          <h3>{p.name}</h3>
          <p className="price">{p.price != null ? `${p.price.toLocaleString("th-TH")} บาท` : "ราคาตามประกาศของโรงพยาบาล"}</p>
          <details>
            <summary>รายการตรวจ {p.items.length} รายการ</summary>
            <ul className="items">{p.items.map((i) => <li key={i.code}>{i.name}</li>)}</ul>
          </details>
        </div>
      ))}
      <Prep notes={pk.notes} fasting={pk.needs_fasting} />
      <button className="btn primary" onClick={goDays}>จองผ่านระบบ</button>
      <button className="btn ghost" onClick={newScreening}>ทำแบบคัดกรองใหม่</button>
    </div>
  );
}

function Prep({ notes, fasting }) {
  if (!notes.length) return <div className="card soft"><h3>การเตรียมตัว</h3><p>ไม่ต้องงดน้ำงดอาหาร</p></div>;
  return (
    <div className="card soft">
      <h3>การเตรียมตัว</h3>
      <ul className="items">{notes.map((n) => <li key={n}>{n}</li>)}</ul>
      {fasting && <p className="muted">รายการตรวจของท่านต้องงดอาหาร จึงจองได้เฉพาะช่วงเช้า</p>}
    </div>
  );
}

function DayPicker({ onBack, onBooked }) {
  const [data, setData] = useState(null);
  const [hold, setHold] = useState(null);       // {date, session, left (seconds)}
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const secondsLeft = (expires, now) => Math.max(0, Math.round((new Date(expires) - new Date(now)) / 1000));

  const load = useCallback(async () => {
    try {
      const d = await api("/booking/days");
      setData(d);
      setHold(d.hold ? { ...d.hold, left: secondsLeft(d.hold.expires_at, d.now) } : null);
    } catch (e) { setError(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!hold) return undefined;
    const t = setInterval(() => setHold((h) => (h ? { ...h, left: Math.max(0, h.left - 1) } : h)), 1000);
    return () => clearInterval(t);
  }, [hold?.date, hold?.session]);

  async function pick(date, session) {
    setBusy(true); setError("");
    try {
      const h = await api("/booking/hold", { method: "POST", body: { date, session } });
      setHold({ ...h, left: secondsLeft(h.expires_at, h.now) });
    } catch (e) { setError(e.message); await load(); }
    finally { setBusy(false); }
  }

  async function confirm() {
    setBusy(true); setError("");
    try { await api("/booking/confirm", { method: "POST" }); onBooked(); }
    catch (e) { setError(e.message); setHold(null); await load(); }
    finally { setBusy(false); }
  }

  if (!data) return error ? <div className="alert error">{error}</div> : <p className="muted">กำลังโหลด…</p>;

  if (hold) {
    const mm = String(Math.floor(hold.left / 60)).padStart(2, "0"), ss = String(hold.left % 60).padStart(2, "0");
    return (
      <div className="stack">
        <h2>ยืนยันการจอง</h2>
        <div className="card">
          <div className="big">{thDate(hold.date)}</div>
          <div className="big accent">{SESSION[hold.session]} เริ่ม {data.sessions[hold.session]} น.</div>
          <p className={hold.left ? "muted" : "warn"}>
            {hold.left ? `ระบบกันที่นั่งนี้ไว้ให้อีก ${mm}:${ss} นาที` : "หมดเวลากันที่นั่งแล้ว ยังยืนยันได้ถ้าช่วงนี้ยังมีที่ว่าง"}
          </p>
        </div>
        {error && <div className="alert error">{error}</div>}
        <button className="btn primary" disabled={busy} onClick={confirm}>{busy ? "กำลังจอง…" : "ยืนยันการจอง"}</button>
        <button className="btn ghost" disabled={busy} onClick={() => setHold(null)}>เลือกวันหรือช่วงอื่น</button>
      </div>
    );
  }

  const allFull = data.days.every((d) => !d.am_available && !d.pm_available);
  return (
    <div className="stack">
      <h2>เลือกวันและช่วงเวลา</h2>
      <p className="muted">
        {data.needs_fasting ? "รายการตรวจของท่านต้องงดอาหาร จึงเลือกได้เฉพาะช่วงเช้า" : "เลือกได้ทั้งช่วงเช้าและช่วงบ่าย"}
      </p>
      {error && <div className="alert error">{error}</div>}
      {data.days.map((d) => (
        <div className="day" key={d.date}>
          <div className="day-name">{thShort(d.date)}</div>
          <div className="day-slots">
            <Slot label={`เช้า ${data.sessions.AM}`} ok={d.am_available} busy={busy} onClick={() => pick(d.date, "AM")} />
            <Slot label={`บ่าย ${data.sessions.PM}`} ok={d.pm_available} busy={busy}
              note={d.fasting_am_only ? "ต้องงดอาหาร" : null} onClick={() => pick(d.date, "PM")} />
          </div>
        </div>
      ))}
      {allFull && <div className="alert info">ทั้ง 5 วันเต็มแล้ว กรุณากลับมาจองใหม่ภายหลัง</div>}
      <button className="btn ghost" onClick={onBack}>กลับ</button>
    </div>
  );
}

function Slot({ label, ok, note, busy, onClick }) {
  return (
    <button className={"slot " + (ok ? "ok" : "full")} disabled={!ok || busy} onClick={onClick}>
      <span>{label}</span>
      <small>{ok ? "ว่าง" : note || "เต็ม"}</small>
    </button>
  );
}

function BookingCard({ b, reasons, onChanged }) {
  const [slip, setSlip] = useState(null);
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState("");
  const [again, setAgain] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let url;
    if (b.has_slip) imageUrl("/my/booking/slip").then((u) => { url = u; setSlip(u); }).catch(() => setSlip(null));
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [b.id, b.has_slip]);

  async function cancel() {
    setBusy(true); setError("");
    try {
      await api("/my/booking/cancel", { method: "POST", body: { reason: reason || null, wants_reschedule: again } });
      await onChanged(again);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  return (
    <div className="stack">
      <h2>นัดตรวจสุขภาพของท่าน</h2>
      <div className="card">
        <span className={"badge " + b.status}>{STATUS[b.status]}</span>
        <div className="big">{thDate(b.date)}</div>
        <div className="big accent">{SESSION[b.session]} เริ่ม {b.session_start} น.</div>
        <p>{b.packages.join(", ")}</p>
        {b.status === "pending_staff" && <p className="muted">เจ้าหน้าที่กำลังทำนัดให้ท่าน เมื่อเสร็จแล้วใบนัดจะแสดงในหน้านี้</p>}
      </div>
      {slip && (
        <div className="card">
          <h3>ใบนัด</h3>
          <p className="muted">แสดงใบนัดนี้ให้เจ้าหน้าที่เวชระเบียนในวันตรวจ</p>
          <img className="slip" src={slip} alt="ใบนัดตรวจสุขภาพ" />
        </div>
      )}
      <Prep notes={b.notes} fasting={false} />
      {b.can_cancel && !asking && <button className="btn danger-ghost" onClick={() => setAsking(true)}>ยกเลิกนัด</button>}
      {asking && (
        <div className="card">
          <h3>ยกเลิกนัดนี้</h3>
          <p className="muted">ยกเลิกแล้วที่นั่งจะคืนให้ผู้อื่นทันที หากต้องการเปลี่ยนวัน ให้ยกเลิกแล้วเลือกวันใหม่ (วันที่ต้องการอาจเต็มได้)</p>
          <label className="field"><span>เหตุผล (ไม่บังคับ)</span>
            <select value={reason} onChange={(e) => setReason(e.target.value)}>
              <option value="">ไม่ระบุ</option>
              {reasons.map((r) => <option key={r.code} value={r.code}>{r.label}</option>)}
            </select>
          </label>
          <label className="check">
            <input type="checkbox" checked={again} onChange={(e) => setAgain(e.target.checked)} />
            <span>เลือกวันใหม่ต่อเลย</span>
          </label>
          {error && <div className="alert error">{error}</div>}
          <button className="btn danger" disabled={busy} onClick={cancel}>{busy ? "กำลังยกเลิก…" : "ยืนยันยกเลิกนัด"}</button>
          <button className="btn ghost" disabled={busy} onClick={() => setAsking(false)}>ไม่ยกเลิก</button>
        </div>
      )}
    </div>
  );
}
