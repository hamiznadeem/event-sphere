import Brand from "../components/common/Brand.jsx";
import { Link, Outlet } from "react-router-dom";
import AuthVisualPanel from "../components/auth/AuthVisualPanel.jsx";
import ThemeToggle from "../components/common/ThemeToggle.jsx";

function AuthLayout({ children }) {
  return (
    <div className="split-auth-layout flex h-dvh flex-col bg-app">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded-2xl focus:bg-surface focus:p-3"
      >
        Skip to content
      </a>
      <header className="mx-auto flex min-h-[72px] w-full max-w-[1200px] items-center justify-between gap-3 px-4 sm:px-6">
        <Link to="/" className="text-xl font-bold text-ink">
          <Brand compact />
        </Link>
        <ThemeToggle />
      </header>
      <main
        id="main-content"
        className="flex min-h-0 flex-1 justify-center overflow-y-auto px-4 py-3"
      >
        <div className="my-auto grid w-full max-w-[1152px] items-center gap-8 lg:grid-cols-2 lg:gap-12">
          <div className="split-auth-content mx-auto w-full min-w-0 max-w-[488px] bg-transparent">
            {children || <Outlet />}
          </div>
          <AuthVisualPanel />
        </div>
      </main>
    </div>
  );
}

export default AuthLayout;
