import React, { useEffect, useRef } from "react";
import { IconHeartPulse } from "./icons.jsx";
import "./skipscreeningmodal.css";

// Modal shown when there is no package yet (clinic page and packages page): do the screening, or book now
// without a package (2026-12-19: the backend treats it as blood + fasting = morning only; staff pick the
// package on the day). Closed by "ปิด", Escape or a tap outside, unless busy (screening is opening).
export default function SkipScreeningModal({ busy, error, onScreen, onSkip, onClose }) {
  const firstRef = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = busy ? () => {} : onClose;
  useEffect(() => {
    firstRef.current?.focus();
    const onKey = (e) => { if (e.key === "Escape") closeRef.current(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="skip-sheet" role="presentation" onClick={() => closeRef.current()}>
      <section className="skip-modal" role="dialog" aria-modal="true" aria-labelledby="skip-modal-title"
        aria-describedby="skip-modal-desc" onClick={(e) => e.stopPropagation()}>
        <IconHeartPulse size={40} className="skip-modal__icon" />
        <h2 id="skip-modal-title" className="skip-modal__title">ท่านยังไม่ได้เลือกแพ็กเกจ</h2>
        <p id="skip-modal-desc" className="skip-modal__desc">
          ทำแบบคัดกรองเพื่อเลือกแพ็กเกจที่เหมาะกับท่าน หรือจองวันได้เลยแล้วให้เจ้าหน้าที่ช่วยเลือกแพ็กเกจในวันตรวจ
          (กรณีนี้รับนัดเฉพาะช่วงเช้า และต้องงดน้ำงดอาหารมาก่อน)
        </p>
        {error && <div className="alert error">{error}</div>}
        <div className="skip-modal__actions">
          <button ref={firstRef} type="button" className="btn primary" onClick={onScreen} disabled={busy}>
            {busy ? "กำลังเปิดแบบคัดกรอง…" : "ทำแบบคัดกรองสุขภาพ"}
          </button>
          <button type="button" className="btn ghost" onClick={onSkip} disabled={busy}>จองเลยโดยยังไม่เลือกแพ็กเกจ</button>
          <button type="button" className="skip-modal__close" onClick={onClose} disabled={busy}>ปิด</button>
        </div>
      </section>
    </div>
  );
}
