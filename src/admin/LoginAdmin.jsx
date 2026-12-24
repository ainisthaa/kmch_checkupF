import React, { useState } from "react";
import { api } from "../api.js";
import "./loginadmin.css";

// Staff login page. Logic is the same as the old Login in Admin.jsx (POST /admin/login → onDone);
// only the UI changed (layout from the staff login spec, eye toggle, spinner, empty-field highlight).
export default function LoginAdmin({ onDone }) {
  const [f, setF] = useState({ username: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [invalid, setInvalid] = useState({ username: false, password: false });

  function change(key, value) {
    setF({ ...f, [key]: value });
    setInvalid({ ...invalid, [key]: false });
    setError("");
  }

  async function submit(e) {
    e.preventDefault(); setError("");
    const empty = { username: !f.username, password: !f.password };
    if (empty.username || empty.password) {
      setInvalid(empty);
      setError("กรุณากรอกชื่อผู้ใช้และรหัสผ่าน");
      return;
    }
    setBusy(true);
    try { onDone(await api("/admin/login", { method: "POST", body: f })); } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return (
    <div className="la">
      <main className="la-shell">
        <section className="la-visual" aria-hidden="true">
          {/* Thick "K" stroke, same style and place as the old "U" swoosh */}
          <svg className="la-swoosh" viewBox="0 0 560 560" fill="none">
            <path d="M130 60 V500 M430 60 L150 290 L430 500" stroke="#C9EA4A" strokeOpacity=".5"
              strokeWidth="80" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div className="la-brand">
            <div className="la-brand-mark">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <path d="M12 4v16M4 12h16" stroke="#DAF869" strokeWidth="3.2" strokeLinecap="round" />
              </svg>
            </div>
            <div>
              <div className="la-brand-name">Staff Portal</div>
              <div className="la-brand-sub">ระบบจัดการนัดหมายและรายการจอง</div>
            </div>
          </div>

          <h3 className="la-headline">
            <span className="la-line"><span className="la-nw">ดูรายการนัดหมาย</span><wbr /><span className="la-nw">และตารางแพทย์</span></span>
            <span className="la-line la-nw">ได้ครบในหน้าเดียว</span>
          </h3>
          <p className="la-lead">ยืนยันนัดหมาย จัดการการนัดหมาย และเช็กตารางแพทย์ประจำวันได้ทันที</p>

          <div className="la-floating">
            <div className="la-mini">
              <div className="la-mini-title">
                <span className="la-dot">นัดหมายวันนี้</span>
                <span className="la-round"><ArrowUpRight color="#1E1E27" /></span>
              </div>
              <div className="la-stat"><b>24</b><span>รายการ</span></div>
              <div className="la-avatars">
                <i style={{ background: "#6179FA" }}>ก</i>
                <i style={{ background: "#1E1E27" }}>ส</i>
                <i style={{ background: "#8FA0FF" }}>อ</i>
                <i style={{ background: "#CBD1E1", color: "#1E1E27" }}>+9</i>
              </div>
            </div>

            <div className="la-mini dark">
              <div className="la-mini-title">
                <span className="la-dot">รายการจองถัดไป</span>
                <span className="la-round"><ArrowUpRight color="#fff" /></span>
              </div>
              <div className="la-slot">
                <div className="la-slot-avatar">ว</div>
                <div>
                  <div className="la-slot-name">ตรวจสุขภาพทั่วไป</div>
                  <div className="la-slot-meta">รายการจอง A-012</div>
                </div>
              </div>
              <span className="la-time">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="#1E1E27" strokeWidth="2.2" /><path d="M12 7v5l3 2" stroke="#1E1E27" strokeWidth="2.2" strokeLinecap="round" /></svg>
                ช่วงเช้า
              </span>
            </div>

            <div className="la-mini la-week">
              {[["จ.", 7], ["อ.", 8, "has"], ["พ.", 9], ["พฤ.", 10, "has"], ["ศ.", 11, "active has"], ["ส.", 12], ["อา.", 13]].map(([d, n, cls]) => (
                <div key={n} className={"la-day " + (cls || "")}>{d}<b>{n}</b></div>
              ))}
            </div>
          </div>
        </section>

        <section className="la-panel">
          <span className="la-tag">สำหรับเจ้าหน้าที่</span>
          <h1><span className="la-nw">เข้าสู่ระบบ</span><span className="la-nw">เจ้าหน้าที่</span></h1>
          <p className="la-hint">ใช้บัญชีที่ได้รับจากผู้ดูแลระบบ</p>

          <form id="loginForm" className="la-form" onSubmit={submit} noValidate>
            <div className={"la-field" + (invalid.username ? " invalid" : "")}>
              <label htmlFor="la-username">ชื่อผู้ใช้</label>
              <div className="la-input">
                <input id="la-username" name="username" type="text" value={f.username} onChange={(e) => change("username", e.target.value)}
                  autoComplete="username" placeholder="กรอกชื่อผู้ใช้" required />
                <span className="la-icon">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="8" r="4" stroke="currentColor" strokeWidth="1.8" /><path d="M4 20c1.5-3.5 4.5-5 8-5s6.5 1.5 8 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
                </span>
              </div>
            </div>

            <div className={"la-field" + (invalid.password ? " invalid" : "")}>
              <label htmlFor="la-password">รหัสผ่าน</label>
              <div className="la-input">
                <input id="la-password" name="password" type={showPass ? "text" : "password"} value={f.password} onChange={(e) => change("password", e.target.value)}
                  autoComplete="current-password" placeholder="กรอกรหัสผ่าน" required />
                <span className="la-icon">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><rect x="4.5" y="10.5" width="15" height="10" rx="3" stroke="currentColor" strokeWidth="1.8" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" stroke="currentColor" strokeWidth="1.8" /></svg>
                </span>
                <button type="button" className={"la-eye" + (showPass ? " on" : "")} onClick={() => setShowPass(!showPass)}
                  aria-label={showPass ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}>
                  {showPass ? (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" stroke="currentColor" strokeWidth="1.8" /><circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" /><path d="M4 20 20 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
                  ) : (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" stroke="currentColor" strokeWidth="1.8" /><circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" /></svg>
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div className="la-alert" role="alert">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" /><path d="M12 7.5v5.5M12 16.5v.01" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
                <span>{error}</span>
              </div>
            )}

            <button type="submit" className={"la-submit" + (busy ? " loading" : "")} disabled={busy}>
              <span>เข้าสู่ระบบ</span>
              <span className="la-arrow">
                {busy ? <span className="la-spinner" /> : (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                )}
              </span>
            </button>
          </form>

          <p className="la-foot"><span className="la-nw">เข้าระบบไม่ได้?</span> <span className="la-nw">ติดต่อผู้ดูแลระบบของหน่วยงาน</span></p>
        </section>
      </main>
    </div>
  );
}

function ArrowUpRight({ color }) {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none"><path d="M7 17 17 7M9 7h8v8" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
  );
}
