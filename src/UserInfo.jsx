import React from "react";

// Header "ข้อมูลผู้ใช้" shared by Home and TypeClinic (Home spec 6.1). HN and patient type show only when
// /me sends them; today /me sends display_name only.
export default function UserInfo({ me }) {
  return (
    <header className="user-info">
      <Avatar name={me.display_name} />
      <div className="user-info__text">
        {me.hn && <span className="user-info__hn">เลข HN: {me.hn}</span>}
        {me.patient_type && <span>ประเภทของผู้รับบริการ: {me.patient_type}</span>}
        {me.display_name && <span className="user-info__name">{me.display_name}</span>}
      </div>
    </header>
  );
}

// No avatar image yet: the first letter of the name (without the title) in a circle.
function Avatar({ name }) {
  const initial = (name || "").replace(/^(นาย|นางสาว|นาง|ด\.ช\.|ด\.ญ\.)\s*/, "").trim().charAt(0) || "?";
  return <div className="user-info__avatar" aria-hidden="true">{initial}</div>;
}
