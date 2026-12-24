import React, { useCallback, useEffect, useRef, useState } from "react";
import { api, imageUrl } from "../api.js";
import { useT } from "./i18n.jsx";
import { IconArrowRight, IconCalendar, IconCalendarX, IconClose, IconFileClock, IconFileView, IconHealthcare, IconInfo, IconStethoscope, IconUserAi } from "./icons.jsx";
import StatusBadge from "./StatusBadge.jsx";
import UserInfo from "./UserInfo.jsx";
import "./appointments.css";

// Spec "หน้ารายการนัดหมาย (List Appointment) และหน้ารายละเอียดการนัดหมาย". UI only: the data is still
// GET /my/booking, which holds one current appointment, so the list has 0 or 1 card for now. When an
// appointment history API exists, only toList() has to change.
const asDate = (iso) => new Date(iso + "T00:00:00");

const toList = (data) => (data.booking ? [data.booking] : []);

// Group by month + year, newest month first; inside a month, earliest day first.
function byMonth(list, t) {
  const groups = new Map();
  [...list].sort((a, b) => b.date.localeCompare(a.date)).forEach((b) => {
    const key = b.date.slice(0, 7);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(b);
  });
  return [...groups.entries()].map(([key, items]) => ({ key, title: t.fmt(items[0].date, { month: "long", year: "numeric" }), items: items.reverse() }));
}

// ---------- List Appointment ----------
export function AppointmentList({ me, go }) {
  const t = useT();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/my/booking").then(setData).catch((e) => setError(e.message));
  }, []);

  const groups = data ? byMonth(toList(data), t) : [];
  const empty = data && !groups.length;

  return (
    <main className={`appt-page${empty ? " appt-page--empty" : ""}`}>
      <UserInfo me={me} />
      <h1 className="appt-title">{t.apptAll}</h1>
      <hr className="appt-divider" />

      {error && <div className="alert error">{error}</div>}
      {!data && !error && <p className="appt-muted">{t.loading}</p>}
      {data && data.last_canceled && !data.booking && (
        <div className="alert info">{t.apptCanceledOn(t.longDate(data.last_canceled.date))}</div>
      )}
      {empty && (
        <div className="appointments__empty appt-empty">
          <IconCalendarX size={45} className="appointments__empty-icon" />
          <p className="appointments__empty-text">{t.apptNone}</p>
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
                    <span>{t.fmt(b.date, { month: "short" })}</span>
                  </span>
                  <span className="appt-card__body">
                    <span className="appt-card__text">
                      <span className="appt-card__clinic">{t.clinicName}</span>
                      <span className="appt-card__when">{t.datePrefix}{t.longDate(b.date)}</span>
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
// ยกเลิกนัด cancels at once (no confirm dialog, no reason); the parent then shows a toast.
export function AppointmentDetail({ me, go, onCanceled }) {
  const t = useT();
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
        <h1 className="appt-detail__title">{t.apptDetail}</h1>
        {b && <StatusBadge status={b.status} />}
      </div>

      {error && <div className="alert error">{error}</div>}
      {!data && !error && <p className="appt-muted">{t.loading}</p>}
      {data && !b && (
        <>
          <div className="appointments__empty appt-empty">
            <IconCalendarX size={45} className="appointments__empty-icon" />
            <p className="appointments__empty-text">{t.noUpcoming}</p>
          </div>
          <div className="appt-actions">
            <button type="button" className="appt-btn appt-btn--back" onClick={() => go("appointments")}>{t.back}</button>
          </div>
        </>
      )}
      {b && <Detail b={b} me={me} go={go} onCanceled={onCanceled} />}
    </main>
  );
}

function Detail({ b, me, go, onCanceled }) {
  const t = useT();
  const [slip, setSlip] = useState(null);
  const [viewing, setViewing] = useState(false);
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
      await api("/my/booking/cancel", { method: "POST", body: { reason: null, wants_reschedule: false } });
      onCanceled();
    } catch (e) { setError(e.message); setBusy(false); }
  }

  return (
    <>
      <button type="button" className="appt-view-btn" onClick={() => setViewing(true)}>
        <IconFileView size={20} className="appt-view-btn__icon" />
        <span>{t.apptViewSlip}</span>
      </button>

      {b.status === "pending_staff" && (
        <p className="appt-detail__note">{t.apptPendingNote}</p>
      )}

      <ul className="appt-rows">
        <li className="appt-row"><IconHealthcare className="appt-row__icon" /><span>{t.clinicName}</span></li>
        <li className="appt-row">
          <IconCalendar className="appt-row__icon" />
          <span>{t.datePrefix}{t.longDate(b.date)}<br /><span className="appt-row__sub">{t.session[b.session]}</span></span>
        </li>
        {b.packages && b.packages.length > 0 && (
          <li className="appt-row"><IconStethoscope className="appt-row__icon" /><span>{b.packages.join(", ")}</span></li>
        )}
        {b.without_package && (
          <li className="appt-row"><IconStethoscope className="appt-row__icon" /><span>{t.apptNoPackage}</span></li>
        )}
        {me.display_name && (
          <li className="appt-row appt-row--name"><IconUserAi className="appt-row__icon" /><span>{me.display_name}</span></li>
        )}
      </ul>

      <section className="appt-info" aria-labelledby="appt-info-title">
        <IconInfo className="appt-info__icon" />
        <div className="appt-info__text">
          <h2 id="appt-info-title" className="appt-info__title">{t.beforeVisit}</h2>
          {(b.notes || []).map((n) => <p key={n}>{n}</p>)}
          <p>{t.documents}</p>
        </div>
      </section>

      {viewing && (
        <SlipModal date={b.date} hasSlip={b.has_slip} slip={slip} onClose={() => setViewing(false)} />
      )}

      {error && <div className="alert error">{error}</div>}
      {b.can_cancel && (
        <div className="appt-actions">
          <button type="button" className="appt-btn appt-btn--back" disabled={busy} onClick={() => go("appointments")}>{t.back}</button>
          <button type="button" className="appt-btn appt-btn--cancel" disabled={busy} onClick={cancel}>
            {busy ? t.apptCanceling : t.apptCancel}
          </button>
        </div>
      )}
    </>
  );
}

// Modal "ดูใบนัด": the slip staff uploaded, or an empty state until they do. Closed by X (or Escape).
function SlipModal({ date, hasSlip, slip, onClose }) {
  const t = useT();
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
            <h2 id="slip-modal-title" className="slip-modal__title">{t.slipTitle}</h2>
            <p className="slip-modal__sub">
              <span>{t.clinicName}</span>
              <span className="slip-modal__dot" aria-hidden="true">·</span>
              <span className="slip-modal__date">{t.datePrefix}{t.longDate(date)}</span>
            </p>
          </div>
          <button ref={closeRef} type="button" className="slip-modal__close" aria-label={t.close} onClick={onClose}>
            <IconClose size={24} strokeWidth={1.8} />
          </button>
        </header>

        <div className="slip-modal__body">
          {hasSlip ? (
            <div className="slip-modal__slot">
              {slip
                ? <img className="slip-modal__img" src={slip} alt={t.slipAlt} />
                : <span className="slip-modal__label">{t.slipLoading}</span>}
            </div>
          ) : (
            <div className="slip-modal__empty">
              <IconFileClock size={48} className="slip-modal__empty-icon" />
              <h3 className="slip-modal__empty-title">{t.slipNone}</h3>
              <p className="slip-modal__empty-desc">{t.slipNoneDesc1}<br />{t.slipNoneDesc2}</p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
