import React, { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";
import { useT } from "./i18n.jsx";
import { IconCalendar, IconHealthcare, IconInfo, IconUser } from "./icons.jsx";
import UserInfo from "./UserInfo.jsx";
import "./selectday.css";

// หน้านัดหมาย (spec "หน้านัดหมาย: ลำดับการแสดงวันที่และช่วงเวลา"). Replaces the old DayPicker with the same
// booking calls: choosing a session holds the seat (POST /booking/hold, 15-minute countdown under the
// review), "ยืนยันการนัด" confirms it (POST /booking/confirm).
// Everything the staff set on the Admin page flows in from the backend: the days shown, closed days, the
// session start times, what is full, and the preparation notes.
// Step 1: date chips only. Step 2: a date is chosen -> sessions, review, preparation, buttons.
// Step 3: a session is held -> "ยืนยันการนัด" can be pressed.
const secondsLeft = (expires, now) =>
  Math.max(0, Math.round((new Date(expires) - new Date(now)) / 1000));

// What each session of a day allows. The PM rule is the spec's
// selectable = available && !(requires_fasting && afternoon); the backend checks it again on hold.
function slotsOf(day, fasting) {
  const pmFasting = fasting || day.fasting_am_only;
  return {
    AM: { ok: day.am_available, fasting: false },
    PM: { ok: day.pm_available && !pmFasting, fasting: pmFasting },
  };
}
const dayOpen = (d, fasting) => {
  const s = slotsOf(d, fasting);
  return s.AM.ok || s.PM.ok;
};

export default function SelectDay({ me, onBooked }) {
  const t = useT();
  const chipDate = (iso) => t.fmt(iso, { day: "numeric", month: "short" });
  const [data, setData] = useState(null);
  const [notes, setNotes] = useState([]);
  const [date, setDate] = useState(null); // chosen date (step 2)
  const [hold, setHold] = useState(null); // {date, session, left (seconds)} (step 3)
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const load = useCallback(async () => {
    try {
      const [d, p] = await Promise.all([
        api("/booking/days"),
        api("/my/packages"),
      ]);
      setData(d);
      setNotes(p.notes);
      if (d.hold) {
        // a seat still held from before: show it again
        setDate(d.hold.date);
        setHold({ ...d.hold, left: secondsLeft(d.hold.expires_at, d.now) });
      }
      return d;
    } catch (e) {
      setError(e.message);
      return null;
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    if (!hold) return undefined;
    const t = setInterval(
      () => setHold((h) => (h ? { ...h, left: Math.max(0, h.left - 1) } : h)),
      1000,
    );
    return () => clearInterval(t);
  }, [hold?.date, hold?.session]);

  async function pick(d, session) {
    setBusy(true);
    setError("");
    try {
      const h = await api("/booking/hold", {
        method: "POST",
        body: { date: d, session },
      });
      setHold({ ...h, left: secondsLeft(h.expires_at, h.now) });
    } catch (e) {
      setError(e.message);
      setHold(null);
      const fresh = await load();
      if (
        fresh &&
        !fresh.days.some((x) => x.date === d && dayOpen(x, fresh.needs_fasting))
      )
        setDate(null);
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    setBusy(true);
    setConfirming(true);
    setError("");
    try {
      onBooked(await api("/booking/confirm", { method: "POST" }));
    } catch (e) {
      // -> Finish with the new booking
      setError(e.message);
      setHold(null);
      await load();
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  function chooseDate(d) {
    if (d.date === date) return; // same date again: nothing happens
    setDate(d.date);
    setHold(null);
    setError(""); // new date: the chosen session is cleared
    if (data.needs_fasting && slotsOf(d, true).AM.ok) pick(d.date, "AM"); // fasting: morning is the only choice
  }

  function back() {
    // back to step 1
    setDate(null);
    setHold(null);
    setError("");
  }

  if (!data) {
    return (
      <main className="selectday">
        <UserInfo me={me} />
        {error ? (
          <div className="alert error sd-gap">{error}</div>
        ) : (
          <p className="sd-note sd-gap">{t.loading}</p>
        )}
      </main>
    );
  }

  const day = date ? data.days.find((d) => d.date === date) : null;
  const slots = day ? slotsOf(day, data.needs_fasting) : null;
  const held = hold && hold.date === date ? hold : null;
  const allFull = data.days.every((d) => !dayOpen(d, data.needs_fasting));
  const mm = held ? String(Math.floor(held.left / 60)).padStart(2, "0") : "";
  const ss = held ? String(held.left % 60).padStart(2, "0") : "";
  // Notes under the session row: the fasting rule, or which session is full.
  const slotNotes = slots
    ? ["AM", "PM"]
        .filter((s) => !slots[s].ok)
        .map((s) => (slots[s].fasting ? t.sdFastingNote : t.sdSessionFull(t.session[s])))
    : [];

  return (
    <main className="selectday">
      <UserInfo me={me} />

      <h1 className="sd-title sd-title--first">{t.sdDaysTitle}</h1>
      <p className="sd-note sd-note--intro sd-note--soft">
        {t.sdDaysIntro}
      </p>
      {data.without_package && (
        <p className="sd-note sd-note--intro sd-note--soft">
          <strong>{t.sdNoteLabel}</strong>{t.sdNoPackageNote}
        </p>
      )}
      <div className="sd-chips sd-chips--date" role="group" aria-label={t.sdDateGroup}>
        {data.days.map((d) => {
          const open = dayOpen(d, data.needs_fasting);
          return (
            <button
              key={d.date}
              type="button"
              aria-pressed={d.date === date}
              className={"sd-chip" + (d.date === date ? " is-selected" : "")}
              disabled={!open || busy}
              title={open ? undefined : t.sdFull}
              onClick={() => chooseDate(d)}
            >
              {chipDate(d.date)}
            </button>
          );
        })}
      </div>
      {allFull && (
        <p className="sd-note sd-note--below">
          {t.sdAllFull}
        </p>
      )}

      {day && (
        <>
          <h2 className="sd-title sd-title--slots">
            {t.sdSlotsTitle}
          </h2>
          <div
            className="sd-chips sd-chips--time"
            role="group"
            aria-label={t.sdSlotGroup}
          >
            {["AM", "PM"].map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={held?.session === s}
                className={
                  "sd-chip" + (held?.session === s ? " is-selected" : "")
                }
                disabled={!slots[s].ok || busy}
                title={slots[s].fasting ? t.sdFastingNote : undefined}
                onClick={() => held?.session !== s && pick(day.date, s)}
              >
                {t.session[s]}
              </button>
            ))}
          </div>
          {slotNotes.map((n) => (
            <p key={n} className="sd-note sd-note--below">
              {n}
            </p>
          ))}

          <h2 className="sd-title sd-title--review">{t.sdReview}</h2>
          <ul className="sd-review">
            <li className="sd-review__row">
              <IconHealthcare className="sd-review__icon" />
              <span>{t.clinicName}</span>
            </li>
            <li className="sd-review__row">
              <IconCalendar className="sd-review__icon" />
              <span>
                {t.datePrefix}{t.longDate(day.date)}
                {held && ` (${t.session[held.session]})`}
              </span>
            </li>
            <li className="sd-review__row">
              <IconUser className="sd-review__icon" />
              <span>{me.display_name}</span>
            </li>
          </ul>
          {held && (
            <p className="sd-note sd-note--timer">
              {held.left
                ? t.sdHeld(`${mm}:${ss}`)
                : t.sdHoldExpired}
            </p>
          )}

          <section className="sd-prep" aria-labelledby="sd-prep-title">
            <IconInfo className="sd-prep__icon" />
            <div className="sd-prep__text">
              <h2 id="sd-prep-title" className="sd-prep__title">
                {t.beforeVisit}
              </h2>
              {notes.map((n) => (
                <p key={n}>{n}</p>
              ))}
              <p>{t.documents}</p>
            </div>
          </section>

          {error && <div className="alert error sd-gap">{error}</div>}

          <div className="sd-actions">
            <button
              type="button"
              className="sd-btn sd-btn--back"
              disabled={busy}
              onClick={back}
            >
              {t.back}
            </button>
            <button
              type="button"
              className="sd-btn sd-btn--confirm"
              disabled={!held || busy}
              onClick={confirm}
            >
              {confirming ? t.sdBooking : t.sdConfirm}
            </button>
          </div>
        </>
      )}
      {!day && error && <div className="alert error sd-gap">{error}</div>}
    </main>
  );
}
