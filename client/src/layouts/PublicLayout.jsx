import { useEffect } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import { Outlet, useMatch, useLocation } from "react-router-dom";
import DiscoveryRail from "../components/navigation/DiscoveryRail.jsx";
import PublicNav from "../components/navigation/PublicNav.jsx";
import Alert from "../components/common/Alert.jsx";
import useLogout from "../hooks/useLogout.js";
import Footer from "../components/navigation/Footer.jsx";

function PublicLayout({ children, user }) {
  const auth = useAuth();
  const { handleLogout, loggingOut, logoutError } = useLogout(auth);
  const home = useMatch("/");
  const catalog = useMatch("/expos");
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) document.scrollingElement?.scrollTo?.(0, 0);
  }, [pathname, hash]);
  return (
    <div className="flex min-h-dvh flex-col bg-app discovery">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded-2xl focus:bg-surface focus:p-3"
      >
        Skip to content
      </a>
      <PublicNav
        user={auth?.user || user}
        onLogout={auth ? handleLogout : undefined}
        loggingOut={loggingOut}
        initializing={auth?.isInitializing}
      />
      <div className="mx-auto flex w-full max-w-[1376px] flex-1">
        <DiscoveryRail user={auth?.user || user} />
        <main
          id="main-content"
          className={
            home
              ? "min-w-0 flex-1 px-4 pb-8 md:px-2"
              : `min-w-0 max-w-[1200px] flex-1 px-4 sm:px-6 ${catalog ? "pb-8" : "py-8 sm:py-10"}`
          }
        >
          {logoutError && (
            <Alert tone="error" title="Sign out failed">
              {logoutError}
            </Alert>
          )}
          {children || <Outlet />}
        </main>
      </div>
      <Footer />
    </div>
  );
}

export default PublicLayout;
