import React, { useState } from "react";
import { Chevron, IconBrain, IconCalendar, IconHeartPulse, IconMedicalFile } from "./icons.jsx";
import "./profile.css";

// Profile page (spec "หน้าโปรไฟล์ (Profile)", 393 x 852). UI only: every part shows only when /me sends
// its data, and today /me sends display_name only. Fields read, when the API adds them:
//   me.patient_type, me.avatar_url,
//   me.screening = { last_date: "2026-12-03", next_round: "2027-12", progress: { done, total },
//                    pending_form: { title, estimated_minutes, status: "in_progress" | "not_started" } }
//   me.info = { area, postal_code, coverage, weight_kg, height_cm }
// Buttons use the existing actions: "ทำต่อ" = the screening web, "ดูแผนดูแลของฉัน" = the packages page.

// MOCK (sample data from the spec) until /me sends these fields. Real values from /me win field by field.
// To remove: set MOCK = null.
const MOCK = {
  patient_type: "OPD",
  screening: {
    last_date: "2026-12-03",
    next_round: "2027-12",
    progress: { done: 4, total: 5 },
    pending_form: { title: "แบบสอบถามความจำ 8 ข้อ", estimated_minutes: 3, status: "in_progress" },
  },
  info: { area: "ลำปลาทิว", postal_code: "10520", coverage: "ประกันสังคม", weight_kg: 58.5, height_cm: 162 },
};

export default function Profile({ me: realMe, go, openScreening }) {
  const me = MOCK ? { ...MOCK, ...withoutNulls(realMe) } : realMe;
  const [error, setError] = useState("");

  async function continueScreening() {
    try { await openScreening(); } catch (e) { setError(e.message); }
  }

  return (
    <main className="profile">
      <ProfileHeader me={me} />
      {error && <div className="alert error">{error}</div>}
      <ScreeningCard screening={me.screening} onContinue={continueScreening} onPlan={() => go("packages")} />
      <MyInfo info={me.info} />
    </main>
  );
}

// 01 · avatar, name, patient type
function ProfileHeader({ me }) {
  // First letter of the name without the title, skipping Thai leading vowels (แพท → พ).
  const initial = (me.display_name || "").replace(/^(นาย|นางสาว|นาง|ด\.ช\.|ด\.ญ\.)\s*/, "").trim()
    .replace(/^[เแโใไ]+/, "").charAt(0) || "?";
  return (
    <header className="profile-header">
      {me.avatar_url
        ? <img className="profile-header__avatar" src={me.avatar_url} alt="" />
        : <div className="profile-header__avatar" aria-hidden="true">{initial}</div>}
      <div className="profile-header__text">
        {me.display_name && <span className="profile-header__name">{me.display_name}</span>}
        {me.patient_type && <span className="profile-header__type">ประเภทของผู้รับบริการ: {me.patient_type}</span>}
      </div>
    </header>
  );
}

// 02 · screening card. Hidden when there is no screening data.
function ScreeningCard({ screening, onContinue, onPlan }) {
  if (!screening) return null;
  const { last_date, next_round, progress, pending_form } = screening;
  const hasProgress = progress && progress.total > 0;
  const pct = hasProgress ? Math.min(100, (progress.done / progress.total) * 100) : 0;
  const complete = hasProgress && progress.done >= progress.total;

  return (
    <section className="screening-card" aria-labelledby="screening-title">
      <div className="screening-card__head">
        <span className="screening-card__icon"><IconHeartPulse size={32} /></span>
        <h2 id="screening-title" className="screening-card__title">การคัดกรองสุขภาพ</h2>
      </div>

      {last_date && (
        <div className="screening-card__last">
          <span className="screening-card__label">ทำล่าสุด</span>
          <span className="screening-card__date">{shortDate(last_date)}</span>
        </div>
      )}
      {next_round && (
        <p className="screening-card__next">
          <IconCalendar size={20} strokeWidth={1.6} className="screening-card__next-icon" />
          รอบถัดไป {monthYear(next_round)}
        </p>
      )}

      {(hasProgress || pending_form) && <hr className="screening-card__divider" />}

      {hasProgress && (
        <div className="screening-progress">
          <div className="screening-progress__row">
            <span>{complete ? "ทำแบบคัดกรองครบแล้ว" : "แบบคัดกรองยังไม่ครบ"}</span>
            <span>{progress.done} จาก {progress.total} ส่วน</span>
          </div>
          <div className="screening-progress__track" role="progressbar" aria-valuemin={0} aria-valuemax={progress.total}
            aria-valuenow={progress.done} aria-label="ความคืบหน้าแบบคัดกรอง">
            <div className="screening-progress__bar" style={{ width: pct + "%" }} />
          </div>
        </div>
      )}

      {pending_form && (
        <div className="pending-form">
          <span className="pending-form__icon"><IconBrain size={32} /></span>
          <span className="pending-form__text">
            <span className="pending-form__title">{pending_form.title}</span>
            {pending_form.estimated_minutes != null && (
              <span className="pending-form__sub">ประมาณ {pending_form.estimated_minutes} นาที</span>
            )}
          </span>
          <button type="button" className="pending-form__btn" onClick={onContinue}>
            {pending_form.status === "in_progress" ? "ทำต่อ" : "ทำเลย"}
          </button>
        </div>
      )}

      <button type="button" className="plan-btn" onClick={onPlan}>
        ดูแผนดูแลของฉัน
        <Chevron />
      </button>
    </section>
  );
}

// 04 · my info (no card background). Hidden when there is no info at all; each row only when it has a value.
function MyInfo({ info }) {
  if (!info) return null;
  const join = (...xs) => xs.filter((x) => x != null && x !== "").join(" · ");
  const rows = [
    ["พื้นที่", join(info.area, info.postal_code)],
    ["สิทธิรักษา", info.coverage],
    ["น้ำหนัก · ส่วนสูง", join(info.weight_kg != null && `${info.weight_kg} กก.`, info.height_cm != null && `${info.height_cm} ซม.`)],
  ].filter(([, v]) => v);
  if (!rows.length) return null;

  return (
    <section className="my-info" aria-labelledby="my-info-title">
      <div className="my-info__head">
        <IconMedicalFile size={32} className="my-info__icon" />
        <h2 id="my-info-title" className="my-info__title">ข้อมูลของฉัน</h2>
      </div>
      <dl className="my-info__list">
        {rows.map(([k, v]) => (
          <div className="my-info__row" key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

const withoutNulls = (o) => Object.fromEntries(Object.entries(o || {}).filter(([, v]) => v != null));

// Buddhist-era short dates: "3 ธ.ค. 2569", "ธ.ค. 2570".
const shortDate = (iso) => new Date(iso + "T00:00:00").toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric" });
const monthYear = (ym) => new Date(ym.slice(0, 7) + "-01T00:00:00").toLocaleDateString("th-TH", { month: "short", year: "numeric" });
