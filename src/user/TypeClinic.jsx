import React, { useEffect, useState } from "react";
import { api } from "../api.js";
import { IconHealthcare } from "./icons.jsx";
import UserInfo from "./UserInfo.jsx";
import SkipScreeningModal from "./SkipScreeningModal.jsx";
import { useT } from "./i18n.jsx";
import "./typeclinic.css";

// "คลินิกเฉพาะทาง" (spec "คลินิกเฉพาะทาง - Design Spec (Responsive)"). Opened from "เริ่มการจอง!" and the
// "คลินิกที่เปิดให้บริการ" card on Home. Only the checkup clinic exists today; the list takes more later.
// Picking it does what "เริ่มการจอง!" did before: show the booking if there is one, else pick a day if a
// package is chosen, else (without_package) a modal asks: do the screening, or book now without a package
// (morning only; staff pick the package on the day).
const CLINICS = [{ code: "checkup", name: (t) => t.clinicName }];

export default function TypeClinic({ me, go, openScreening }) {
  const t = useT();
  const [state, setState] = useState(null);       // {hasBooking, hasPackages}
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);    // no package yet: screening or book without one

  useEffect(() => {
    Promise.all([api("/my/booking"), api("/my/packages")])
      .then(([b, p]) => setState({ hasBooking: !!b.booking, hasPackages: !p.without_package && p.packages.length > 0 }))
      .catch((e) => setError(e.message));
  }, []);

  async function pick() {
    if (!state) return;
    if (state.hasBooking) return go("booking");     // one booking at a time: show it instead
    if (state.hasPackages) return go("selectday");
    setError(""); setAsking(true);                  // no package yet: let them choose
  }

  async function screen() {
    setBusy(true); setError("");
    try { await openScreening(); } catch (e) { setError(e.message); setBusy(false); }
  }

  return (
    <main className="clinic-page">
      <UserInfo me={me} />
      <h1 className="page-title">{t.clinicsTitle}</h1>
      {error && !asking && <div className="alert error">{error}</div>}
      <ul className="clinic-list">
        {CLINICS.map((c) => (
          <li key={c.code}>
            <button type="button" className="clinic-card" onClick={pick} disabled={!state || busy}>
              <IconHealthcare className="clinic-card__icon" />
              <span className="clinic-card__name">{c.name(t)}</span>
            </button>
          </li>
        ))}
      </ul>
      {asking && (
        <SkipScreeningModal busy={busy} error={error} onScreen={screen}
          onSkip={() => go("selectday")} onClose={() => { setAsking(false); setError(""); }} />
      )}
    </main>
  );
}
