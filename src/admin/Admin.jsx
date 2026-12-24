import React, { useEffect, useState } from "react";
import { api } from "../api.js";
import LoginAdmin from "./LoginAdmin.jsx";
import AdminHome from "./AdminHome.jsx";
import AdminBookings from "./AdminBookings.jsx";
import AdminSeats from "./AdminSeats.jsx";
import AdminSettings from "./AdminSettings.jsx";
import AdminMedhis from "./AdminMedhis.jsx";
import AdminHolidays from "./AdminHolidays.jsx";
import kmchLogo from "../img/kmch-logo.png";
import Ic from "./staffIcons.jsx";

// Staff page. Spec: specs/checkup_system.md ("หน้าแอดมิน")
export default function Admin() {
  const [admin, setAdmin] = useState(undefined); // undefined = loading, null = logged out
  const [tab, setTab] = useState("home");
  const [nav, setNav] = useState({ n: 0 }); // options when another tab is opened from Home (filter, open row)

  useEffect(() => {
    api("/admin/me")
      .then(setAdmin)
      .catch(() => setAdmin(null));
  }, []);
  if (admin === undefined)
    return (
      <div className="admin">
        <p className="muted">กำลังโหลด…</p>
      </div>
    );
  if (!admin) return <LoginAdmin onDone={setAdmin} />;

  const tabs = [
    ["home", "หน้าหลัก"],
    ["bookings", "รายการจอง"],
    ["medhis", "งานยกเลิกใน MEDHIS"],
    ["seats", "จำนวนรับจอง"],
    ["holidays", "ปฏิทินวันหยุด"],
    ["settings", "ตั้งค่า"],
  ];
  const go = (k, opts = {}) => {
    setTab(k);
    setNav({ ...opts, n: nav.n + 1 });
  };
  return (
    <div className="admin ah-shell">
      <header className="ah-top">
        <div className="ah-brand">
          <img src={kmchLogo} alt="โรงพยาบาลพระจอมเกล้าเจ้าคุณทหาร (KMCH)" />
        </div>
        <nav className="ah-tabs">
          {tabs.map(([k, label]) => (
            <button
              key={k}
              className="ah-tab"
              aria-current={tab === k ? "page" : undefined}
              onClick={() => go(k)}
            >
              <Ic name={k} />
              {label}
            </button>
          ))}
        </nav>
        <span className="ah-user">
          <span className="ah-user-avatar" aria-hidden="true">
            {(admin.username || "?")[0]}
          </span>
          {admin.username}
          <button
            className="ah-logout"
            onClick={async () => {
              await api("/admin/logout", { method: "POST" });
              setAdmin(null);
            }}
          >
            <Ic name="logout" size={16} />
            ออกจากระบบ
          </button>
        </span>
      </header>
      {tab === "home" && <AdminHome username={admin.username} onGo={go} />}
      {tab === "bookings" && (
        <AdminBookings
          key={nav.n}
          initialStatus={nav.status}
          initialOpen={nav.open}
        />
      )}
      {tab === "seats" && <AdminSeats onGo={go} />}
      {tab === "settings" && <AdminSettings />}
      {tab === "holidays" && <AdminHolidays />}
      {tab === "medhis" && <AdminMedhis onGo={go} />}
    </div>
  );
}
