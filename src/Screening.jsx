import React, { useEffect, useState } from "react";
import { api } from "./api.js";

// STAND-IN for the friend's screening web. The real one is built by another team and writes the chosen
// packages straight into the shared database; this page does the same through /api/screening/mock.
export default function Screening({ token }) {
  const [catalog, setCatalog] = useState(null);
  const [picked, setPicked] = useState([]);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { api("/screening/catalog").then(setCatalog).catch((e) => setError(e.message)); }, []);
  const toggle = (code) => setPicked((p) => (p.includes(code) ? p.filter((c) => c !== code) : [...p, code]));

  async function submit() {
    setError("");
    try { await api("/screening/mock", { method: "POST", body: { token, package_codes: picked } }); setDone(true); }
    catch (e) { setError(e.message); }
  }

  return (
    <div className="phone">
      <header className="appbar alt">
        <div className="appbar-title">แบบคัดกรองสุขภาพ</div>
        <div className="appbar-sub">หน้าจำลอง (ของจริงเป็นเว็บของทีมเพื่อน)</div>
      </header>
      <main className="content stack">
        {done ? (
          <>
            <div className="card"><h3>บันทึกแพ็กเกจที่เลือกแล้ว</h3><p>ปิดหน้านี้ แล้วกลับไปที่โปรแกรมตรวจสุขภาพเพื่อจอง</p></div>
            <a className="btn primary" href="#/">กลับไปที่โปรแกรมตรวจสุขภาพ</a>
          </>
        ) : (
          <>
            <p className="muted">เว็บจริงจะถามคำถามสุขภาพแล้วแนะนำแพ็กเกจ หน้านี้ให้เลือกแพ็กเกจเองเพื่อทดลองระบบจอง</p>
            {!catalog && !error && <p className="muted">กำลังโหลด…</p>}
            {catalog && catalog.map((p) => (
              <label className={"card pick" + (picked.includes(p.code) ? " on" : "")} key={p.code}>
                <input type="checkbox" checked={picked.includes(p.code)} onChange={() => toggle(p.code)} />
                <div>
                  <h3>{p.name}</h3>
                  <p className="price">{p.price != null ? `${p.price.toLocaleString("th-TH")} บาท` : "ราคาตามประกาศของโรงพยาบาล"}</p>
                  <p className="muted">
                    {p.requires_fasting ? "ต้องงดอาหาร" : "ไม่ต้องงดอาหาร"} · {p.needs_blood ? "มีเจาะเลือด" : "ไม่เจาะเลือด"}
                  </p>
                </div>
              </label>
            ))}
            {error && <div className="alert error">{error}</div>}
            <button className="btn primary" disabled={!picked.length || !token} onClick={submit}>เสร็จสิ้น</button>
            {!token && <div className="alert error">ลิงก์ไม่ถูกต้อง กรุณาเปิดจากโปรแกรมตรวจสุขภาพ</div>}
          </>
        )}
      </main>
    </div>
  );
}
