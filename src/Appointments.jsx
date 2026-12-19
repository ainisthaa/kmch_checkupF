import React, { useCallback, useEffect, useRef, useState } from "react";
import { api, imageUrl, SESSION } from "./api.js";
import { IconArrowRight, IconCalendar, IconCalendarX, IconClock, IconClose, IconFile, IconHealthcare, IconInfo, IconStethoscope, IconUserAi, IconView } from "./icons.jsx";
import StatusBadge from "./StatusBadge.jsx";
import UserInfo from "./UserInfo.jsx";
import "./appointments.css";

// Spec "หน้ารายการนัดหมาย (List Appointment) และหน้ารายละเอียดการนัดหมาย". UI only: the data is still
// GET /my/booking, which holds one current appointment, so the list has 0 or 1 card for now. When an
// appointment history API exists, only toList() has to change.
const CLINIC_NAME = "คลินิกตรวจสุขภาพ";
const DOCUMENTS = "เตรียมบัตรประชาชน และบัตรนักศึกษาหรือบุคลากร";

const asDate = (iso) => new Date(iso + "T00:00:00");
const longDate = (iso) => asDate(iso).toLocaleDateString("th-TH", { day: "numeric", month: "long", year: "numeric" });
const monthTitle = (iso) => asDate(iso).toLocaleDateString("th-TH", { month: "long", year: "numeric" }); // ธันวาคม 2569
const shortMonth = (iso) => asDate(iso).toLocaleDateString("th-TH", { month: "short" });                // ธ.ค.

const toList = (data) => (data.booking ? [data.booking] : []);

// Group by month + year, newest month first; inside a month, earliest day first.
function byMonth(list) {
  const groups = new Map();
  [...list].sort((a, b) => b.date.localeCompare(a.date)).forEach((b) => {
    const key = b.date.slice(0, 7);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(b);
  });
  return [...groups.entries()].map(([key, items]) => ({ key, title: monthTitle(items[0].date), items: items.reverse() }));
}

// ---------- List Appointment ----------
export function AppointmentList({ me, go }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/my/booking").then(setData).catch((e) => setError(e.message));
  }, []);

  const groups = data ? byMonth(toList(data)) : [];

  return (
    <main className="appt-page">
      <UserInfo me={me} />
      <h1 className="appt-title">การนัดหมายทั้งหมด</h1>
      <hr className="appt-divider" />

      {error && <div className="alert error">{error}</div>}
      {!data && !error && <p className="appt-muted">กำลังโหลด…</p>}
      {data && data.last_canceled && !data.booking && (
        <div className="alert info">ยกเลิกนัด{longDate(data.last_canceled.date)}แล้ว</div>
      )}
      {data && !groups.length && (
        <div className="appointments__empty appt-empty">
          <IconCalendarX size={45} className="appointments__empty-icon" />
          <p className="appointments__empty-text">ขณะนี้ยังไม่มีการนัดหมาย</p>
        </div>
      )}

      {groups.map((g) => (
        <section key={g.key} className="appt-month" aria-label={g.title}>
          <h2 className="appt-month__title">{g.title}</h2>
          <ul className="appt-month__list">
            {g.items.map((b) => (
              <li key={b.id}>
                <button type="button" className="appt-card" onClick={() => go("booking")}>
                  <span className="appt-card__date" aria-hidden="true">
                    <span>{asDate(b.date).getDate()}</span>
                    <span>{shortMonth(b.date)}</span>
                  </span>
                  <span className="appt-card__body">
                    <span className="appt-card__text">
                      <span className="appt-card__clinic">{CLINIC_NAME}</span>
                      <span className="appt-card__when">วันที่ {longDate(b.date)}</span>
                    </span>
                    <IconArrowRight size={20} className="appt-card__chevron" />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}

// ---------- Appointment Detail (+ ย้อนกลับ / ยกเลิกนัด when can_cancel) ----------
export function AppointmentDetail({ me, go, reload }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try { setData(await api("/my/booking")); } catch (e) { setError(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const b = data && data.booking;

  return (
    <main className="appt-page appt-detail">
      <UserInfo me={me} />

      <div className="appt-detail__head">
        <h1 className="appt-detail__title">รายละเอียดการนัดหมาย</h1>
        {b && <StatusBadge status={b.status} />}
      </div>

      {error && <div className="alert error">{error}</div>}
      {!data && !error && <p className="appt-muted">กำลังโหลด…</p>}
      {data && !b && (
        <>
          <div className="appointments__empty appt-empty">
            <IconCalendarX size={45} className="appointments__empty-icon" />
            <p className="appointments__empty-text">ขณะนี้ยังไม่มีการนัดหมายที่กำลังจะมาถึง</p>
          </div>
          <div className="appt-actions">
            <button type="button" className="appt-btn appt-btn--back" onClick={() => go("appointments")}>ย้อนกลับ</button>
          </div>
        </>
      )}
      {b && (
        <Detail b={b} me={me} reasons={data.cancel_reasons} go={go}
          onChanged={async (again) => { await reload(); go(again ? "selectday" : "home"); }} />
      )}
    </main>
  );
}

function Detail({ b, me, reasons, go, onChanged }) {
  const [slip, setSlip] = useState(null);
  const [asking, setAsking] = useState(false);
  const [viewing, setViewing] = useState(false);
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
    <>
      <button type="button" className="appt-view-btn" onClick={() => setViewing(true)}>
        <IconView size={20} className="appt-view-btn__icon" />
        <span>ดูใบนัด</span>
      </button>

      {b.status === "pending_staff" && (
        <p className="appt-detail__note">เจ้าหน้าที่กำลังทำนัดให้ท่าน เมื่อเสร็จแล้วใบนัดจะแสดงในหน้านี้</p>
      )}

      <ul className="appt-rows">
        <li className="appt-row"><IconHealthcare className="appt-row__icon" /><span>{CLINIC_NAME}</span></li>
        <li className="appt-row">
          <IconCalendar className="appt-row__icon" />
          <span>วันที่ {longDate(b.date)}<br /><span className="appt-row__sub">{SESSION[b.session]} เริ่ม {b.session_start} น.</span></span>
        </li>
        {b.packages && b.packages.length > 0 && (
          <li className="appt-row"><IconStethoscope className="appt-row__icon" /><span>{b.packages.join(", ")}</span></li>
        )}
        {b.without_package && (
          <li className="appt-row"><IconStethoscope className="appt-row__icon" /><span>ยังไม่ได้เลือกแพ็กเกจ (เจ้าหน้าที่ช่วยเลือกในวันตรวจ)</span></li>
        )}
        {me.display_name && (
          <li className="appt-row appt-row--name"><IconUserAi className="appt-row__icon" /><span>{me.display_name}</span></li>
        )}
      </ul>

      <section className="appt-info" aria-labelledby="appt-info-title">
        <IconInfo className="appt-info__icon" />
        <div className="appt-info__text">
          <h2 id="appt-info-title" className="appt-info__title">ก่อนมารับบริการ</h2>
          {(b.notes || []).map((n) => <p key={n}>{n}</p>)}
          <p>{DOCUMENTS}</p>
        </div>
      </section>

      {viewing && (
        <SlipModal date={b.date} hasSlip={b.has_slip} slip={slip} onClose={() => setViewing(false)} />
      )}

      {b.can_cancel && (
        <div className="appt-actions">
          <button type="button" className="appt-btn appt-btn--back" onClick={() => go("appointments")}>ย้อนกลับ</button>
          <button type="button" className="appt-btn appt-btn--cancel" onClick={() => setAsking(true)}>ยกเลิกนัด</button>
        </div>
      )}

      {asking && (
        <div className="appt-sheet" role="presentation" onClick={() => !busy && setAsking(false)}>
          <section className="appt-confirm" role="dialog" aria-modal="true" aria-labelledby="appt-confirm-title"
            onClick={(e) => e.stopPropagation()}>
            <header className="appt-confirm__head">
              <IconCalendarX size={40} className="appt-confirm__icon" />
              <h2 id="appt-confirm-title" className="appt-confirm__title">ยืนยันการยกเลิกนัด</h2>
              <p className="appt-confirm__when">วันที่ {longDate(b.date)}</p>
            </header>

            <p className="appt-confirm__note">
              <IconInfo size={18} className="appt-confirm__note-icon" />
              <span>ยกเลิกแล้วที่นั่งจะคืนให้ผู้อื่น หากต้องการเปลี่ยนวัน ให้ยกเลิกแล้วเลือกวันใหม่ (วันที่ต้องการอาจเต็มได้)</span>
            </p>

            <fieldset className="appt-reasons">
              <legend className="appt-reasons__label">เหตุผล <span>(ไม่บังคับ)</span></legend>
              {[{ code: "", label: "ไม่ระบุ" }, ...reasons].map((r) => (
                <label key={r.code || "none"} className={"appt-reason" + (reason === r.code ? " is-selected" : "")}>
                  <input type="radio" name="cancel-reason" value={r.code} checked={reason === r.code}
                    onChange={() => setReason(r.code)} disabled={busy} />
                  <span>{r.label}</span>
                </label>
              ))}
            </fieldset>

            <label className="appt-check">
              <input type="checkbox" checked={again} onChange={(e) => setAgain(e.target.checked)} disabled={busy} />
              <span>เลือกวันใหม่ต่อเลย</span>
            </label>

            {error && <div className="alert error">{error}</div>}
            <div className="appt-actions appt-actions--confirm">
              <button type="button" className="appt-btn appt-btn--back" disabled={busy} onClick={() => setAsking(false)}>ย้อนกลับ</button>
              <button type="button" className="appt-btn appt-btn--cancel" disabled={busy} onClick={cancel}>
                {busy ? "กำลังยกเลิก…" : "ยกเลิกนัด"}
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}

// Modal "ดูใบนัด": the slip staff uploaded, or an empty state until they do. Closed by X (or Escape).
function SlipModal({ date, hasSlip, slip, onClose }) {
  const closeRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e) => { if (e.key === "Escape") onCloseRef.current(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="appt-sheet" role="presentation">
      <section className="slip-modal" role="dialog" aria-modal="true" aria-labelledby="slip-modal-title">
        <header className="slip-modal__head">
          <div className="slip-modal__heading">
            <h2 id="slip-modal-title" className="slip-modal__title">ใบนัด</h2>
            <p className="slip-modal__sub">
              <span>{CLINIC_NAME}</span>
              <span className="slip-modal__dot" aria-hidden="true">·</span>
              <span className="slip-modal__date">วันที่ {longDate(date)}</span>
            </p>
          </div>
          <button ref={closeRef} type="button" className="slip-modal__close" aria-label="ปิด" onClick={onClose}>
            <IconClose size={24} strokeWidth={1.8} />
          </button>
        </header>

        <div className="slip-modal__body">
          {hasSlip ? (
            <div className="slip-modal__slot">
              {slip
                ? <img className="slip-modal__img" src={slip} alt="ใบนัดตรวจสุขภาพ" />
                : <span className="slip-modal__label">กำลังโหลดใบนัด…</span>}
            </div>
          ) : (
            <div className="slip-modal__empty">
              <div className="slip-modal__empty-icon">
                <IconFile size={60} strokeWidth={1.4} className="slip-modal__file" />
                <span className="slip-modal__badge"><IconClock size={26} strokeWidth={1.8} /></span>
              </div>
              <div className="slip-modal__empty-text">
                <h3 className="slip-modal__empty-title">เจ้าหน้าที่ยังไม่ได้อัพโหลดใบนัด</h3>
                <p className="slip-modal__empty-desc">ใบนัดจะแสดงที่นี่หลังเจ้าหน้าที่ยืนยันและอัพโหลดเรียบร้อยแล้ว กรุณากลับมาตรวจสอบอีกครั้ง</p>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
