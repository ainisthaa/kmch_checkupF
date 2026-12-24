import React, { useEffect, useState } from "react";
import Patient from "./user/Patient.jsx";
import Screening from "./user/Screening.jsx";
import Admin from "./admin/Admin.jsx";

// Tiny hash router: #/ (mini app), #/screening?token=..., #/admin
function useHash() {
  const [hash, setHash] = useState(window.location.hash || "#/");
  useEffect(() => {
    const on = () => setHash(window.location.hash || "#/");
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return hash;
}

export default function App() {
  const hash = useHash();
  const [path, query = ""] = hash.replace(/^#/, "").split("?");
  if (path.startsWith("/admin")) return <Admin />;
  if (path.startsWith("/screening"))
    return <Screening token={new URLSearchParams(query).get("token") || ""} />;
  return <Patient />;
}
