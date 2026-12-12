import React from "react";
import "./statusbadge.css";

// Status pill with a coloured dot (spec "ปรับหน้าสรุปการนัด (Finish) และหน้า Home"). Used on the Finish page
// and the Home appointment card only; the Admin page and the booking page keep their old .badge.
// Backend status -> look: pending_staff = pending (orange), confirmed (green), canceled = cancelled (red).
const LOOK = {
  pending_staff: { mod: "pending", text: "รอการยืนยัน" },
  confirmed: { mod: "confirmed", text: "ยืนยันแล้ว" },
  canceled: { mod: "cancelled", text: "ยกเลิก" },
};

export default function StatusBadge({ status, small = false }) {
  const look = LOOK[status];
  if (!look) return null;
  return (
    <span className={`status-badge status-badge--${look.mod}` + (small ? " status-badge--sm" : "")}>
      <span className="status-badge__dot" aria-hidden="true" />
      <span className="status-badge__text">{look.text}</span>
    </span>
  );
}
