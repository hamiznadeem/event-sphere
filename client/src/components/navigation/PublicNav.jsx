import Brand from "../common/Brand.jsx";
import NotificationLink from "./NotificationLink.jsx";
import { getRoleHome } from "../../constants/roles.js";
import { useEffect, useState } from "react";
import {
  FiMenu,
  FiX,
  FiUserPlus,
  FiUser,
  FiMessageSquare,
} from "react-icons/fi";
import { Link, useMatch, useLocation } from "react-router-dom";
import { publicLinks, currentPublicLink } from "../../constants/navigation.js";
import ExpoSearch from "../expo/ExpoSearch.jsx";
import ThemeToggle from "../common/ThemeToggle.jsx";
import UserMenu from "./UserMenu.jsx";
import IconButton from "../common/IconButton.jsx";

const authLink =
  "inline-flex min-h-11 items-center justify-center gap-1 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap transition-colors min-[360px]:gap-1.5 min-[360px]:px-3 min-[360px]:text-sm sm:min-h-13 sm:gap-2 sm:px-5";

function PublicNav({ user, onLogout, loggingOut, initializing = false }) {
  const active = currentPublicLink(useLocation());
  const home = useMatch("/");
  const catalog = useMatch("/expos");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        document.getElementById("public-menu-toggle")?.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <header className="bg-app">
      <div className="mx-auto flex min-h-[88px] max-w-[1376px] flex-wrap items-center justify-between gap-x-1 gap-y-3 sm:gap-x-4 px-4 py-4 sm:px-6">
        <Link
          to="/"
          className="text-xl font-bold tracking-tight text-ink max-[530px]:[&_svg]:hidden"
          onClick={() => setOpen(false)}
        >
          <Brand compact />
        </Link>
        {(home || catalog) && <ExpoSearch inCatalog={Boolean(catalog)} />}
        <div className="flex items-center gap-1.5">
          {user ? (
            <div className="hidden md:block">
              <Link
                to={`/${user.role}/messages`}
                className="discovery-circle"
                title="Messages"
                aria-label="Messages"
              >
                <FiMessageSquare size={19} aria-hidden="true" />
              </Link>
            </div>
          ) : (
            !initializing && (
              <>
                <Link
                  to="/login"
                  className={`${authLink} bg-surface text-ink hover:bg-hover`}
                  onClick={() => setOpen(false)}
                >
                  <FiUser size={18} aria-hidden="true" /> Sign In
                </Link>
                <Link
                  to="/register"
                  className={`${authLink} bg-action text-action-text hover:opacity-90`}
                  onClick={() => setOpen(false)}
                >
                  <FiUserPlus size={18} aria-hidden="true" /> Register
                </Link>
              </>
            )
          )}
          {user && <NotificationLink role={user.role} header />}
          {user && (
            <div onClickCapture={() => setOpen(false)}>
              <UserMenu
                user={user}
                workspace={getRoleHome(user.role)}
                onLogout={onLogout}
                loggingOut={loggingOut}
              />
            </div>
          )}
          <IconButton
            id="public-menu-toggle"
            label={open ? "Close menu" : "Open menu"}
            icon={open ? <FiX /> : <FiMenu />}
            aria-expanded={open}
            aria-controls="public-mobile-menu"
            onClick={() => setOpen((value) => !value)}
            className="md:hidden"
          />
        </div>
      </div>
      {open && (
        <nav
          id="public-mobile-menu"
          aria-label="Mobile public navigation"
          className="border-t border-line px-4 py-4 md:hidden"
        >
          <div className="mx-auto flex max-w-[1200px] flex-col gap-2">
            {publicLinks.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                aria-current={active === to ? "page" : undefined}
                to={to}
                onClick={() => setOpen(false)}
                className="flex items-center gap-3 rounded-2xl px-3 py-2 text-ink hover:bg-hover aria-[current=page]:bg-action aria-[current=page]:text-action-text"
              >
                <Icon aria-hidden="true" size={18} />
                {label}
              </Link>
            ))}
            {user && (
              <Link
                to={getRoleHome(user.role)}
                onClick={() => setOpen(false)}
                className="rounded-2xl px-3 py-2 text-ink hover:bg-hover"
              >
                My workspace
              </Link>
            )}
            <div className="px-3 pt-2">
              <ThemeToggle />
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}

export default PublicNav;
