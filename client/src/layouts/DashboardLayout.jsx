import { useAuth } from "../context/AuthContext.jsx";
import useLogout from "../hooks/useLogout.js";
import Alert from "../components/common/Alert.jsx";
import { useState, useEffect } from "react";
import { Outlet } from "react-router-dom";
import Sidebar from "../components/navigation/Sidebar.jsx";
import DashboardHeader from "../components/navigation/DashboardHeader.jsx";
import { useRealtime } from "../context/RealtimeContext.jsx";

function DashboardLayout({
  role,
  demonstration = false,
  items,
  title,
  user,
  notificationCount,
  onLogout,
  children,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const [initialTool, setInitialTool] = useState(null);
  function openMenu(tool = null) {
    setInitialTool(tool);
    setMobileOpen(true);
  }
  useEffect(() => {
    if (demonstration) return;
    function shortcut(event) {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "k" &&
        !document.querySelector("dialog[open]")
      ) {
        event.preventDefault();
        openMenu();
      }
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, [demonstration]);
  const discovery = !demonstration;
  const auth = useAuth();
  const { unreadCount } = useRealtime();
  const { handleLogout, loggingOut, logoutError } = useLogout(auth);
  return (
    <div
      className={
        discovery
          ? "dashboard-shell mx-auto grid min-h-dvh max-w-[1376px] grid-rows-[auto_1fr] bg-app md:grid-cols-[88px_minmax(0,1fr)]"
          : "flex min-h-dvh bg-app"
      }
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded-2xl focus:bg-surface focus:p-3"
      >
        Skip to content
      </a>
      <Sidebar
        railRole={discovery ? role : null}
        user={auth?.user || user}
        notificationCount={auth ? unreadCount : notificationCount}
        items={items}
        initialTool={initialTool}
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
      />
      <div className={discovery ? "contents" : "min-w-0 flex-1"}>
        <DashboardHeader
          notificationCount={auth ? unreadCount : notificationCount}
          demonstration={demonstration}
          role={role}
          title={title}
          user={auth?.user || user}
          onLogout={auth ? handleLogout : onLogout}
          loggingOut={loggingOut}
          onOpenMenu={openMenu}
        />
        <main
          id="main-content"
          className={
            discovery
              ? "min-w-0 px-4 pt-2 pb-10 md:pl-2 md:pr-6"
              : "mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8"
          }
        >
          {logoutError && (
            <Alert tone="error" title="Sign out failed">
              {logoutError}
            </Alert>
          )}
          {children || <Outlet context={{ openMenu }} />}
        </main>
      </div>
    </div>
  );
}

export default DashboardLayout;
