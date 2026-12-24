import React, { useCallback, useEffect, useState } from "react";
import { api, resetUid } from "../api.js";
import { LangProvider, LangSwitch, useT } from "./i18n.jsx";
import {
  Chevron, IconAddToList, IconCalendar, IconCalendarX, IconCheck, IconHealthcare, IconHome, IconPropertyEdit, IconStethoscope, IconTaskDaily, IconUserCircle,
} from "./icons.jsx";
import heroImg from "../img/สอบถามและให้คำแนะนำยา-4.png";
import packageImg from "../img/29.png";
import "./patient.css";
import TypeClinic from "./TypeClinic.jsx";
import SelectDay from "./SelectDay.jsx";
import Finish from "./Finish.jsx";
import StatusBadge from "./StatusBadge.jsx";
import UserInfo from "./UserInfo.jsx";
import Profile from "./Profile.jsx";
import NewAndPackage from "./NewAndPackage.jsx";
import { AppointmentDetail, AppointmentList } from "./Appointments.jsx";

// Patient mini app opened from the Rich Menu "โปรแกรมตรวจสุขภาพ".
// Order (2026-12-10): the screening is done BEFORE this app (Quick Reply -> screening web). The first time
// the app opens it asks for consent, then identity (HN first; name + phone + national ID if no HN), and
// after that it shows the chosen package with booking, status and cancel.
export default function Patient() {
  return <LangProvider><PatientApp /></LangProvider>;
}

function PatientApp() {
  const t = useT();
  const [me, setMe] = useState(null);
  const [view, setView] = useState("home");     // home | typeclinic | selectday | finish | newandpackage | appointments | booking | profile
  const [error, setError] = useState("");
  const [finished, setFinished] = useState(null);   // booking just sent, for the Finish page
  const [toast, setToast] = useState("");            // short message that fades out by itself
  // Deep link #/?view=selectday (the button at the end of the screening): once registered, go straight to
  // the day picker, or to the booking if there is one already. Read once, then the URL is cleaned.
  const [wanted, setWanted] = useState(() => new URLSearchParams(window.location.hash.split("?")[1] || "").get("view"));

  const load = useCallback(async () => {
    try { setMe(await api("/me")); setError(""); } catch (e) { setError(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { window.scrollTo(0, 0); }, [view]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3000);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    if (wanted !== "selectday" || !me || !me.registered) return;
    setView(me.has_booking ? "booking" : "selectday");
    setWanted(null);
    window.history.replaceState(null, "", "#/");
  }, [wanted, me]);

  const registered = me && me.registered;
  const go = (v) => setView(v);
  let body;
  if (registered && view === "home") body = <Home me={me} go={go} />;
  else if (registered && view === "typeclinic") body = <TypeClinic me={me} go={go} openScreening={openScreening} />;
  else if (registered && view === "selectday") body = <SelectDay me={me} onBooked={(b) => { setFinished(b); go("finish"); load(); }} />;
  else if (registered && view === "finish" && finished) body = <Finish me={me} booking={finished} />;
  else if (registered && view === "newandpackage") body = <NewAndPackage go={go} openScreening={openScreening} />;
  else if (registered && view === "appointments") body = <AppointmentList me={me} go={go} />;
  else if (registered && view === "booking") body = <AppointmentDetail me={me} go={go}
    onCanceled={() => { load(); go("home"); setToast(t.canceledToast); }} />;
  else if (registered && view === "profile") body = <Profile me={me} go={go} openScreening={openScreening} />;
  else {
    body = (
      <Page>
        <div className="lang-row"><LangSwitch /></div>
        {error && <div className="alert error">{error}</div>}
        {!me && !error && <p className="muted">{t.loading}</p>}
        {me && !me.consented && <Consent onDone={load} />}
        {me && me.consented && !me.registered && <Identity onDone={load} />}
      </Page>
    );
  }

  return (
    <div className={"app" + (registered ? " has-nav" : "")}>
      {body}
      <footer className="demo-bar">
        {t.demoMode} ·{" "}
        <button className="link" onClick={openScreening}>{t.demoQuickReply}</button> ·{" "}
        <button className="link" onClick={() => { resetUid(); window.location.reload(); }}>{t.demoNewUser}</button>
      </footer>
      {registered && <BottomNav view={view} go={go} />}
      {toast && (
        <div key={toast} className="toast" role="status">
          <IconCheck size={20} strokeWidth={2} className="toast__icon" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

function Page({ children }) {
  return <main className="page">{children}</main>;
}

// "home", the 2nd item (booking: the clinic page), the 3rd (the appointment list) and the 4th (profile) work.
function BottomNav({ view, go }) {
  const t = useT();
  // Booking pages (clinic, day picker, Finish) light the 2nd item; Home stays pressable as the way out.
  // The appointment list and its detail light the 3rd item.
  const current = view === "typeclinic" || view === "selectday" || view === "finish" ? "edit"
    : view === "appointments" || view === "booking" ? "tasks" : view;
  const items = [
    { key: "home", label: t.nav.home, Icon: IconHome, onClick: () => go("home") },
    { key: "edit", label: t.nav.edit, Icon: IconPropertyEdit, onClick: () => go("typeclinic") },
    { key: "tasks", label: t.nav.tasks, Icon: IconTaskDaily, onClick: () => go("appointments") },
    { key: "profile", label: t.nav.profile, Icon: IconUserCircle, onClick: () => go("profile") },
  ];
  return (
    <nav className="bottom-nav" aria-label={t.nav.label}>
      {items.map(({ key, label, Icon, onClick }) => (
        <button key={key} type="button" aria-label={label} title={label} disabled={!onClick} onClick={onClick}
          aria-current={current === key ? "page" : undefined}
          className={"bottom-nav__item" + (current === key ? " bottom-nav__item--active" : "")}>
          <Icon />
        </button>
      ))}
    </nav>
  );
}

// In LINE this is the Quick Reply "แบบคัดกรองสุขภาพ": no consent or identity, only a random token.
async function openScreening() {
  const r = await api("/screening/session", { method: "POST" });
  window.location.hash = "#/screening?token=" + encodeURIComponent(r.screening_token);
}

function Consent({ onDone }) {
  const t = useT();
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError("");
    try { await api("/consent", { method: "POST", body: { consent: true } }); await onDone(); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="stack">
      <h2>{t.consentTitle}</h2>
      <div className="card">
        <h3>{t.consentHeading}</h3>
        <p>{t.consentBody}</p>
        <p className="muted">{t.consentNote}</p>
        <label className="check">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <span>{t.consentAgree}</span>
        </label>
      </div>
      {error && <div className="alert error">{error}</div>}
      <button className="btn primary" disabled={busy || !agree}>{busy ? t.saving : t.consentSubmit}</button>
    </form>
  );
}

function Identity({ onDone }) {
  const t = useT();
  const [mode, setMode] = useState("hn");            // "hn" first; "id" when the patient has no HN
  const [f, setF] = useState({ hn: "", full_name: "", phone: "", national_id: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError("");
    const body = mode === "hn" ? { hn: f.hn } : { full_name: f.full_name, phone: f.phone, national_id: f.national_id };
    try { await api("/register", { method: "POST", body }); await onDone(); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="stack">
      <h2>{t.idTitle}</h2>
      {mode === "hn" ? (
        <>
          <p className="muted">{t.idHnHint}</p>
          <label className="field"><span>{t.idHn}</span>
            <input value={f.hn} onChange={set("hn")} inputMode="numeric" autoComplete="off" required /></label>
        </>
      ) : (
        <>
          <p className="muted">{t.idNoHnHint}</p>
          <label className="field"><span>{t.idName}</span>
            <input value={f.full_name} onChange={set("full_name")} autoComplete="name" required /></label>
          <label className="field"><span>{t.idPhone}</span>
            <input value={f.phone} onChange={set("phone")} inputMode="numeric" placeholder="08xxxxxxxx" required /></label>
          <label className="field"><span>{t.idNationalId}</span>
            <input value={f.national_id} onChange={set("national_id")} inputMode="numeric" maxLength={17} required /></label>
        </>
      )}
      {error && <div className="alert error">{error}</div>}
      <button className="btn primary" disabled={busy}>{busy ? t.saving : t.idSubmit}</button>
      <button type="button" className="btn ghost" disabled={busy}
        onClick={() => { setError(""); setMode(mode === "hn" ? "id" : "hn"); }}>
        {mode === "hn" ? t.idNoHn : t.idHaveHn}
      </button>
    </form>
  );
}

// Home screen (design spec "Home Screen - Design Spec (Responsive)"). It only moves the existing actions:
// "เริ่มการจอง!" and the clinic card = the clinic page (TypeClinic), the appointment box = the booking card,
// the package card = screening, "ดูทั้งหมด" of packages = the chosen packages + preparation.
function Home({ me, go }) {
  const t = useT();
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
    try { await openScreening(); } catch (e) { setError(e.message); }
  }

  const ready = data && pk;
  const booking = ready ? data.booking : null;

  function trackStatus() {
    if (booking) go("booking");
    else document.getElementById("my-appointments")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  return (
    <main className="home">
      <UserInfo me={me} action={<LangSwitch />} />

      <h1 className="title">{t.homeTitle}</h1>

      <div className="home__col">
        <section className="hero-card" aria-labelledby="hero-title">
          <img className="hero-card__image" src={heroImg} alt="" />
          <div className="hero-card__body">
            <h2 id="hero-title" className="hero-card__title">{t.heroTitle}</h2>
            <p className="hero-card__desc">{t.heroDesc}</p>
            <button type="button" className="cta" onClick={() => go("typeclinic")}>{t.heroCta}</button>
          </div>
        </section>

        {error && <div className="alert error">{error}</div>}
        {ready && data.last_canceled && !booking && (
          <div className="alert info">{t.canceledOn(t.fullDate(data.last_canceled.date))}</div>
        )}

        <section className="appointments" id="my-appointments" aria-labelledby="appt-title">
          <div className="section-header">
            <h2 id="appt-title" className="section-header__title section-header__title--500">{t.myAppointments}</h2>
            {booking && <SeeAll onClick={() => go("appointments")} />}
          </div>
          {!ready && !error && <div className="appointments__empty"><p className="appointments__empty-text">{t.loading}</p></div>}
          {ready && !booking && (
            <div className="appointments__empty">
              <IconCalendarX size={45} className="appointments__empty-icon" />
              <p className="appointments__empty-text">{t.noUpcoming}</p>
            </div>
          )}
          {booking && (
            <button type="button" className="appointment-card" onClick={() => go("booking")}>
              <span className="appointment-card__row">
                <IconHealthcare className="appointment-card__icon" />
                <span className="appointment-card__clinic">{t.clinicName}</span>
                <StatusBadge status={booking.status} small />
              </span>
              <span className="appointment-card__row">
                <IconCalendar className="appointment-card__icon" />
                <span className="appointment-card__date">{t.datePrefix}{t.longDate(booking.date)}</span>
              </span>
            </button>
          )}
        </section>
      </div>

      <div className="home__col">
        <section className="services" aria-labelledby="services-title">
          <h2 id="services-title" className="section-label">{t.servicesTitle}</h2>
          <div className="services__grid">
            <button type="button" className="service-card" onClick={() => go("typeclinic")}>
              <span className="service-card__icon"><IconStethoscope size={20} /></span>
              <span className="service-card__text">
                <span className="service-card__name">{t.serviceClinics}</span>
                <span className="service-card__sub">{t.serviceClinicsSub}</span>
              </span>
            </button>
            <button type="button" className="service-card" onClick={trackStatus} disabled={!ready}>
              <span className="service-card__icon"><IconAddToList size={19} /></span>
              <span className="service-card__text">
                <span className="service-card__name">{t.serviceTrack}</span>
              </span>
            </button>
          </div>
        </section>

        <section className="packages" aria-labelledby="packages-title">
          <div className="section-header">
            <h2 id="packages-title" className="section-header__title">{t.packagesTitle}</h2>
            <SeeAll onClick={() => go("newandpackage")} />
          </div>
          <button type="button" className="package-card" onClick={newScreening}>
            <span className="package-card__text">{t.packageCard1}<br />{t.packageCard2}</span>
            <img className="package-card__image" src={packageImg} alt="" />
          </button>
        </section>
      </div>
    </main>
  );
}

function SeeAll({ onClick }) {
  const t = useT();
  return (
    <button type="button" className="section-header__link" onClick={onClick}>
      {t.seeAll} <Chevron />
    </button>
  );
}
