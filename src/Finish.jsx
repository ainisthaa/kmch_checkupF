import React from "react";
import { IconCalendar, IconHealthcare, IconInfo, IconUser } from "./icons.jsx";
import StatusBadge from "./StatusBadge.jsx";
import UserInfo from "./UserInfo.jsx";
import { useT } from "./i18n.jsx";
import "./selectday.css";
import "./finish.css";

// หน้า Finish: shown right after "ยืนยันการนัด" with the booking that POST /booking/confirm returned
// (status pending_staff -> "รอการยืนยัน"). It reuses the review rows and the preparation box of the day
// picker (selectday.css) so both pages look alike. The only way out is the Home icon in the bottom nav;
// pages are switched in app state, so the browser's back button cannot return here.
export default function Finish({ me, booking }) {
  const t = useT();
  return (
    <main className="selectday finish">
      <UserInfo me={me} />

      <div className="finish__head">
        <h1 className="sd-title finish__title">{t.finishTitle}</h1>
        <StatusBadge status={booking.status} />
      </div>
      <p className="sd-note finish__note">{t.finishNote}</p>

      <ul className="sd-review finish__review">
        <li className="sd-review__row"><IconHealthcare className="sd-review__icon" /><span>{t.clinicName}</span></li>
        <li className="sd-review__row">
          <IconCalendar className="sd-review__icon" />
          <span>{t.datePrefix}{t.longDate(booking.date)} ({t.session[booking.session]})</span>
        </li>
        <li className="sd-review__row"><IconUser className="sd-review__icon" /><span>{me.display_name}</span></li>
      </ul>

      <section className="sd-prep" aria-labelledby="finish-prep-title">
        <IconInfo className="sd-prep__icon" />
        <div className="sd-prep__text">
          <h2 id="finish-prep-title" className="sd-prep__title">{t.beforeVisit}</h2>
          {(booking.notes || []).map((n) => <p key={n}>{n}</p>)}
          <p>{t.documents}</p>
        </div>
      </section>
    </main>
  );
}
