import { useEffect, useRef, useState } from "react";
import { FiGrid, FiChevronDown, FiLogOut, FiUser } from "react-icons/fi";
import { Link } from "react-router-dom";
import Avatar from "../common/Avatar.jsx";
import { profileImageUrl } from "../../services/accountService.js";

function UserMenu({
  user,
  onLogout,
  workspace,
  accountAvailable = true,
  loggingOut = false,
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const triggerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handleClose = (event) => {
      if (event.key === "Escape") {
        triggerRef.current?.focus();
        setOpen(false);
      } else if (
        event.type === "pointerdown" &&
        !containerRef.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("keydown", handleClose);
    document.addEventListener("pointerdown", handleClose);
    return () => {
      document.removeEventListener("keydown", handleClose);
      document.removeEventListener("pointerdown", handleClose);
    };
  }, [open]);

  if (!user)
    return (
      <Link
        to="/account"
        className="text-sm font-medium text-ink hover:text-accent"
      >
        Account
      </Link>
    );

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-label="Account menu"
        title={workspace ? user.name : undefined}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className={
          workspace
            ? "inline-flex min-h-11 items-center gap-1.5 rounded-full bg-surface py-1 pr-2 pl-1 text-sm font-semibold text-ink transition-colors hover:bg-hover aria-expanded:bg-hover sm:min-h-13 sm:gap-2 sm:pr-4 sm:pl-2"
            : "flex min-h-11 items-center gap-2 rounded-2xl px-2 text-sm text-ink hover:bg-hover"
        }
      >
        <Avatar
          src={profileImageUrl(user.profileImage) || user.imageUrl}
          name={user.name}
          size="sm"
        />
        <span
          className={
            workspace
              ? "max-w-[clamp(48px,calc(100vw-272px),112px)] truncate sm:max-w-32 lg:max-w-44"
              : "hidden max-w-28 truncate sm:inline"
          }
        >
          {user.name}
        </span>
        <FiChevronDown aria-hidden="true" />
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-2 w-48 rounded-[28px] border border-line bg-surface p-2 shadow-lg">
          {workspace && (
            <Link
              to={workspace}
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-2xl px-3 py-2 text-sm text-ink hover:bg-hover"
            >
              <FiGrid aria-hidden="true" /> My workspace
            </Link>
          )}
          {accountAvailable && (
            <Link
              to="/account"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-2xl px-3 py-2 text-sm text-ink hover:bg-hover"
            >
              <FiUser aria-hidden="true" /> Account
            </Link>
          )}
          {onLogout && (
            <button
              type="button"
              disabled={loggingOut}
              onClick={() => {
                setOpen(false);
                onLogout();
              }}
              className="flex w-full items-center gap-2 rounded-2xl px-3 py-2 text-left text-sm text-ink hover:bg-hover"
            >
              <FiLogOut aria-hidden="true" /> Sign out
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default UserMenu;
