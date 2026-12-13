import {
  TbBuildingStore,
  TbCalendarCheck,
  TbCalendarEvent,
  TbTicket,
} from "react-icons/tb";
import {
  FiBell,
  FiClipboard,
  FiBarChart2,
  FiBriefcase,
  FiPlus,
  FiBookmark,
  FiPackage,
  FiMic,
  FiMap,
  FiLock,
  FiSliders,
  FiShield,
  FiUserCheck,
  FiEdit3,
  FiRadio,
  FiCalendar,
  FiCompass,
  FiFileText,
  FiGrid,
  FiLifeBuoy,
  FiMail,
  FiTag,
  FiHome,
  FiMessageSquare,
  FiStar,
  FiUser,
  FiUsers,
} from "react-icons/fi";

export const publicLinks = [
  { label: "Explore expos", to: "/expos", icon: FiCompass },
  { label: "Expo directory", to: "/#directory", icon: FiUsers },
  { label: "Home", to: "/", icon: FiHome },
  { label: "Happening now", to: "/#live", icon: FiRadio },
  { label: "Contact us", to: "/contact", icon: FiMail },
  { label: "Privacy policy", to: "/privacy", icon: FiShield },
  { label: "Explore by theme", to: "/#themes", icon: FiTag },
];

export function currentPublicLink({ pathname, hash }) {
  if (pathname.startsWith("/expos/")) return "/expos";
  if (pathname === "/" && publicLinks.some((link) => link.to === "/" + hash))
    return "/" + hash;
  return pathname;
}

export const navigation = {
  admin: [
    { label: "Dashboard", to: "/admin", icon: FiGrid },
    { label: "Expos", to: "/admin/expos", icon: TbCalendarEvent },
    { label: "Feedback", to: "/admin/feedback", icon: FiStar },
    { label: "Support", to: "/admin/support", icon: FiLifeBuoy },
    { label: "Messages", to: "/admin/messages", icon: FiMessageSquare },
    { label: "Notifications", to: "/admin/notifications", icon: FiBell },
    { label: "Account", to: "/account", icon: FiUser },
  ],
  exhibitor: [
    { label: "Dashboard", to: "/exhibitor", icon: FiGrid },
    {
      label: "Company profile",
      to: "/exhibitor/profile",
      shortcut: "Company",
      icon: FiBriefcase,
    },
    {
      label: "Find Expos",
      to: "/exhibitor/applications",
      shortcut: "Find Expos",
      icon: FiCompass,
    },
    {
      label: "My applications",
      to: "/exhibitor/applications?view=mine",
      icon: FiClipboard,
    },
    {
      label: "Booths",
      to: "/exhibitor/booths",
      shortcut: "Booths",
      icon: TbBuildingStore,
    },
    { label: "Messages", to: "/exhibitor/messages", icon: FiMessageSquare },
    { label: "Notifications", to: "/exhibitor/notifications", icon: FiBell },
    { label: "Feedback", to: "/exhibitor/feedback", icon: FiStar },
    { label: "Support", to: "/exhibitor/support", icon: FiLifeBuoy },
    { label: "Account", to: "/account", icon: FiUser },
  ],
  attendee: [
    { label: "Dashboard", to: "/attendee", icon: FiGrid },
    {
      label: "Explore expos",
      to: "/attendee?view=expos",
      shortcut: "Explore",
      icon: FiCompass,
    },
    {
      label: "Registrations",
      to: "/attendee/registrations",
      shortcut: "Expo passes",
      icon: TbTicket,
    },
    {
      label: "My schedule",
      to: "/attendee/schedule",
      shortcut: "Schedule",
      icon: FiCalendar,
    },
    { label: "Messages", to: "/attendee/messages", icon: FiMessageSquare },
    { label: "Notifications", to: "/attendee/notifications", icon: FiBell },
    { label: "Feedback", to: "/attendee/feedback", icon: FiStar },
    { label: "Support", to: "/attendee/support", icon: FiLifeBuoy },
    { label: "Account", to: "/account", icon: FiUser },
  ],
};

// These destinations need a real Expo ID before we can open them.
export const expoTools = [
  {
    label: "Applications",
    icon: FiClipboard,
    shortcut: "Applications",
    path: "/applications",
    keywords: "exhibitors review approvals",
  },
  {
    label: "Floor plans & booths",
    icon: FiMap,
    shortcut: "Booths",
    path: "/floor-plans",
    keywords: "reservations requests layout",
  },
  {
    label: "Sessions",
    icon: FiCalendar,
    shortcut: "Schedule",
    path: "/schedule",
    keywords: "agenda schedule",
    owner: true,
  },
  {
    label: "Speakers",
    icon: FiMic,
    path: "/schedule?tab=speakers",
    owner: true,
  },
  {
    label: "Attendee registrations",
    icon: FiUserCheck,
    shortcut: "Attendees",
    path: "/schedule?tab=attendees",
    keywords: "check-in checked in attendance passes attendees",
    owner: true,
  },
  {
    label: "Analytics",
    icon: FiBarChart2,
    shortcut: "Analytics",
    path: "/analytics",
    keywords: "reports statistics export",
    owner: true,
  },
  { label: "Create session", icon: FiPlus, path: "/schedule/new", owner: true },
  { label: "Edit Expo", icon: FiEdit3, path: "/edit", owner: true },
];

export const roleShortcuts = {
  admin: [
    {
      label: "Attendee accounts",
      icon: FiUsers,
      to: "/admin?view=users&role=attendee",
    },
    {
      label: "Exhibitor accounts",
      icon: FiBriefcase,
      to: "/admin?view=users&role=exhibitor",
    },
    {
      label: "Admin accounts",
      icon: FiShield,
      to: "/admin?view=users&role=admin",
      keywords: "add admin",
    },
  ],
  exhibitor: [
    {
      label: "Documents",
      icon: FiFileText,
      to: "/exhibitor/profile?tab=documents",
    },
    {
      label: "Products",
      icon: FiPackage,
      to: "/exhibitor/profile?tab=products",
    },
    { label: "Staff", icon: FiUsers, to: "/exhibitor/profile?tab=staff" },
  ],
  attendee: [
    {
      label: "Session registrations",
      icon: TbCalendarCheck,
      to: "/attendee/schedule?tab=registrations",
      shortcut: "Sessions",
    },
    {
      label: "Bookmarks",
      icon: FiBookmark,
      to: "/attendee/schedule?tab=bookmarks",
      keywords: "saved",
    },
  ],
};

export function workspaceGroups(role, items) {
  const shared = ["Messages", "Notifications", "Support", "Feedback"];
  const main = items.filter(
    (item) => item.to !== "/account" && !shared.includes(item.label),
  );
  if (role === "admin")
    main.push({ label: "Create Expo", to: "/admin/expos/new", icon: FiPlus });
  const account = [
    ...items.filter((item) => item.to === "/account"),
    {
      label: "Password & security",
      to: "/account?section=security",
      icon: FiLock,
    },
    {
      label: "Notification preferences",
      to: "/account?section=preferences",
      icon: FiSliders,
    },
  ];
  if (role === "attendee")
    account.push({
      label: "Privacy settings",
      to: "/account?section=privacy",
      icon: FiShield,
    });
  return [
    ["Workspace", main],
    ...(role === "admin" ? [["Expo management", expoTools]] : []),
    [
      {
        admin: "User management",
        exhibitor: "Company",
        attendee: "My schedule",
      }[role],
      roleShortcuts[role],
    ],
    ["Communication", items.filter((item) => shared.includes(item.label))],
    ["Account settings", account],
    [
      "Public website",
      publicLinks.filter((item) =>
        ["/", "/expos", "/contact", "/privacy"].includes(item.to),
      ),
    ],
  ];
}

export const dashboardShortcuts = {
  admin: [
    { label: "Manage Users", to: "/admin?view=users", icon: FiUsers },
    { label: "Manage Expos", to: "/admin/expos", icon: TbCalendarEvent },
    ...expoTools.filter((tool) => tool.shortcut),
    {
      label: "Explore public Expos",
      shortcut: "Explore Expos",
      to: "/expos",
      icon: FiCompass,
    },
  ],
  exhibitor: [
    ...navigation.exhibitor.filter((item) => item.shortcut),
    ...roleShortcuts.exhibitor,
    ...navigation.exhibitor.filter((item) =>
      ["Messages", "Support"].includes(item.label),
    ),
  ],
  attendee: [
    ...navigation.attendee.filter((item) => item.shortcut),
    ...roleShortcuts.attendee,
    ...navigation.attendee.filter((item) =>
      ["Messages", "Feedback", "Support"].includes(item.label),
    ),
  ],
};

export function primaryDestination({ pathname, search }) {
  const view = new URLSearchParams(search).get("view");
  if (pathname === "/exhibitor/applications" && view === "mine")
    return "/exhibitor/applications?view=mine";
  if (pathname === "/attendee" && view === "expos")
    return "/attendee?view=expos";
  return "/" + pathname.split("/").slice(1, 3).join("/");
}

export function currentDestination({ pathname, search }) {
  const params = new URLSearchParams(search);
  if (pathname === "/admin" && params.get("view") === "users")
    return "/admin?view=users&role=" + (params.get("role") || "attendee");

  if (
    pathname === "/account" &&
    params.get("section") &&
    params.get("section") !== "profile"
  )
    return "/account?section=" + params.get("section");
  if (
    ["/exhibitor/profile", "/attendee/schedule"].includes(pathname) &&
    params.has("tab") &&
    !["schedule", "company"].includes(params.get("tab"))
  )
    return pathname + "?tab=" + params.get("tab");
  if (pathname.startsWith("/admin/expos/") && pathname !== "/admin/expos/new") {
    const path = pathname.split("/").slice(4).join("/");
    if (!path) return "/admin/expos";
    if (
      path === "schedule" &&
      ["attendees", "speakers"].includes(params.get("tab"))
    )
      return "/schedule?tab=" + params.get("tab");
    return path === "schedule/new" ? "/schedule/new" : "/" + path.split("/")[0];
  }
  return primaryDestination({ pathname, search });
}
