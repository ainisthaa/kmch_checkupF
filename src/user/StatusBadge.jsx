import React from "react";
import { useT } from "./i18n.jsx";
import "./statusbadge.css";

// Status pill with a coloured dot (spec "ปรับหน้าสรุปการนัด (Finish) และหน้า Home"). Used on the Finish page
// and the Home appointment card only; the Admin page and the booking page keep their old .badge.
// Backend status -> look: pending_staff = pending (orange), confirmed (green), canceled = cancelled (red).
const MOD = { pending_staff: "pending", confirmed: "confirmed", canceled: "cancelled" };

export default function StatusBadge({ status, small = false }) {
  const t = useT();
  const mod = MOD[status];
  if (!mod) return null;
  return (
    <span className={`status-badge status-badge--${mod}` + (small ? " status-badge--sm" : "")}>
      <span className="status-badge__dot" aria-hidden="true" />
      <span className="status-badge__text">{t.status[status]}</span>
    </span>
  );
}
