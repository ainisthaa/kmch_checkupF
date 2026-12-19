import React, { useEffect, useState } from "react";
import { api } from "./api.js";
import { IconHealthcare } from "./icons.jsx";
import UserInfo from "./UserInfo.jsx";
import "./typeclinic.css";

// "คลินิกเฉพาะทาง" (spec "คลินิกเฉพาะทาง - Design Spec (Responsive)"). Opened from "เริ่มการจอง!" and the
// "คลินิกที่เปิดให้บริการ" card on Home. Only the checkup clinic exists today; the list takes more later.
// Picking it does what "เริ่มการจอง!" did before: show the booking if there is one, else pick a day if a
// package is chosen. With no package (2026-12-19) the patient chooses: do the screening first, or book now
// without a package (the backend then treats it as blood + fasting = morning only; staff pick the package
// on the day).
const CLINICS = [{ code: "checkup", name: "คลินิกตรวจสุขภาพ" }];

export default function TypeClinic({ me, go, openScreening }) {
  const [state, setState] = useState(null);       // {hasBooking, hasPackages}
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState(false);          // no package: show the two choices

  useEffect(() => {
    Promise.all([api("/my/booking"), api("/my/packages")])
      .then(([b, p]) => setState({ hasBooking: !!b.booking, hasPackages: p.packages.length > 0 }))
      .catch((e) => setError(e.message));
  }, []);

  async function pick() {
    if (!state) return;
    if (state.hasBooking) return go("booking");     // one booking at a time: show it instead
    if (state.hasPackages) return go("selectday");
    setAsk(true);                                   // no package yet: screening first, or book now
  }

  async function screening() {
    setBusy(true); setError("");
    try { await openScreening(); } catch (e) { setError(e.message); setBusy(false); }
  }

  return (
    <main className="clinic-page">
      <UserInfo me={me} />
      <h1 className="page-title">คลินิกเฉพาะทาง</h1>
      {error && <div className="alert error">{error}</div>}
      <ul className="clinic-list">
        {CLINICS.map((c) => (
          <li key={c.code}>
            <button type="button" className="clinic-card" onClick={pick} disabled={!state || busy}>
              <IconHealthcare className="clinic-card__icon" />
              <span className="clinic-card__name">{c.name}</span>
            </button>
          </li>
        ))}
      </ul>
      {ask && (
        <section className="clinic-choice" aria-labelledby="clinic-choice-title">
          <h2 id="clinic-choice-title" className="clinic-choice__title">ท่านยังไม่ได้เลือกแพ็กเกจ</h2>
          <p className="clinic-choice__text">
            ทำแบบคัดกรองเพื่อเลือกแพ็กเกจที่เหมาะกับท่าน หรือจองวันได้เลยแล้วให้เจ้าหน้าที่ช่วยเลือกแพ็กเกจในวันตรวจ
            (กรณีนี้รับนัดเฉพาะช่วงเช้า และต้องงดน้ำงดอาหารมาก่อน)
          </p>
          <div className="clinic-choice__actions">
            <button type="button" className="btn primary" onClick={screening} disabled={busy}>ทำแบบคัดกรองสุขภาพ</button>
            <button type="button" className="btn ghost" onClick={() => go("selectday")} disabled={busy}>
              จองเลยโดยยังไม่เลือกแพ็กเกจ
            </button>
          </div>
        </section>
      )}
    </main>
  );
}
