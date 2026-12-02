import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, ChevronDown, LogOut, ShieldCheck } from "lucide-react";
import api from "../utils/api";

function readNotifications(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value.filter((id) => typeof id === "string") : [];
  } catch { return []; }
}

export default function DashboardHeader({ navigate, contracts, loading, contractsError }) {
  const [user, setUser] = useState(null);
  const [accountError, setAccountError] = useState(false);
  const [panel, setPanel] = useState(null);
  const [readIds, setReadIds] = useState([]);
  const root = useRef(null);
  const accountButton = useRef(null);
  const notificationsButton = useRef(null);
  const panelRef = useRef(null);
  const storageKey = user?.id ? `carwise:notifications:read:${user.id}` : null;

  useEffect(() => {
    let active = true;
    api.get("/auth/me", { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } })
      .then(({ data }) => { if (active) setUser(data.user); })
      .catch((error) => {
        if (!active) return;
        if (error.response?.status === 401) {
          localStorage.removeItem("token");
          navigate("/login");
        } else setAccountError(true);
      });
    return () => { active = false; };
  }, [navigate]);

  useEffect(() => {
    setReadIds(storageKey ? readNotifications(storageKey) : []);
    const sync = (event) => {
      if (event.key === storageKey || event.key === null) setReadIds(storageKey ? readNotifications(storageKey) : []);
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [storageKey]);

  useEffect(() => {
    if (!panel) return;
    const trigger = panel === "account" ? accountButton : notificationsButton;
    panelRef.current?.focus();
    const outside = (event) => {
      if (!root.current?.contains(event.target)) setPanel(null);
    };
    const escape = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setPanel(null);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [panel]);

  const notifications = contracts.filter((contract) =>
    contract._id && contract.status === "analyzed" && contract.analysis &&
    typeof contract.analysis === "object" && !Array.isArray(contract.analysis) && Object.keys(contract.analysis).length > 0
  );
  const unread = !contractsError && Boolean(storageKey) && notifications.some((contract) => !readIds.includes(contract._id));
  const openReport = (id) => {
    const next = [...new Set([...readNotifications(storageKey), ...readIds, id])];
    setReadIds(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* Keep navigation working if storage is unavailable. */ }
    setPanel(null);
    navigate(`/contract/${encodeURIComponent(id)}`);
  };
  const toggle = (name) => setPanel((current) => current === name ? null : name);

  return <header className="dash-topbar">
    <Link className="dash-brand" to="/dashboard" aria-label="CarWise AI Dashboard">
      <span className="dash-brand-mark"><ShieldCheck size={19} /></span><span>CarWise AI</span>
    </Link>
    <nav className="dash-breadcrumb" aria-label="Breadcrumb"><span>Workspace</span><b>/</b><strong aria-current="page">Dashboard</strong></nav>
    <div className="dash-header-actions" ref={root} onBlur={(event) => {
      if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setPanel(null);
    }}>
      <button ref={notificationsButton} className="dash-icon-button" aria-label="Notifications" aria-expanded={panel === "notifications"} aria-controls="dashboard-notifications" onClick={() => toggle("notifications")}>
        <Bell size={18} />{unread && <i aria-label="Unread notifications" />}
      </button>
      <button ref={accountButton} className="dash-profile" onClick={() => toggle("account")} title="Open account menu" aria-label="Open account menu" aria-expanded={panel === "account"} aria-controls="dashboard-account">
        <span className="dash-avatar">{user?.name?.trim().slice(0, 1).toUpperCase() || "?"}</span>
        <span className="dash-profile-copy"><b>{user?.name || "Account"}</b><small>Personal workspace</small></span><ChevronDown size={15} />
      </button>
      {panel && <section ref={panelRef} tabIndex={-1} className="dash-header-panel" id={`dashboard-${panel}`} aria-label={panel === "account" ? "Account menu" : "Notifications"}>
        {panel === "account" ? <>
          <h2>{user?.name || (accountError ? "Unable to load account" : "Loading account...")}</h2>
          <p>Personal workspace</p>
          <button className="dash-logout-button" onClick={() => { localStorage.removeItem("token"); navigate("/login"); }}><LogOut size={17} /> Log out</button>
        </> : <>
          <h2>Notifications</h2>
          {loading || (!user && !accountError) ? <p>Loading notifications...</p> : accountError || contractsError ? <p>Unable to load notifications.</p> : notifications.length ? <ul>{notifications.map((contract) => <li key={contract._id}>
            <button className="dash-notification" onClick={() => openReport(contract._id)}>
              <strong>Your report is ready{!readIds.includes(contract._id) && <span className="dash-unread-label">Unread</span>}</strong>
              <span>{contract.originalName || "Vehicle contract"}</span>
            </button>
          </li>)}</ul> : <p>You’re all caught up</p>}
        </>}
      </section>}
    </div>
  </header>;
}
