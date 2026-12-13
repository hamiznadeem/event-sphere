import { tileStyle } from "../../utils/tileStyle.js";
import { useRef, useEffect, useState } from "react";
import { FiArrowRight, FiArrowLeft, FiHeart, FiCoffee } from "react-icons/fi";
import { Link } from "react-router-dom";
import {
  FiBriefcase,
  FiPenTool,
  FiFilm,
  FiBookOpen,
  FiCompass,
  FiCpu,
  FiMusic,
  FiShoppingBag,
} from "react-icons/fi";
import { TbAtom } from "react-icons/tb";

const categories = [
  { name: "Design", icon: FiPenTool },
  { name: "Technology", icon: FiCpu },
  { name: "Education", icon: FiBookOpen },
  { name: "Business", icon: FiBriefcase },
  { name: "Science", icon: TbAtom },
];

function themeIcon(theme) {
  const category = categories.find(({ name }) =>
    theme.toLowerCase().includes(name.toLowerCase()),
  );
  if (category) return category.icon;
  if (/film|cinema/i.test(theme)) return FiFilm;
  if (/music/i.test(theme)) return FiMusic;
  if (/fashion|retail/i.test(theme)) return FiShoppingBag;
  if (/health/i.test(theme)) return FiHeart;
  if (/food/i.test(theme)) return FiCoffee;
  return FiCompass;
}

export default function ThemeTiles({ expos, searchPath = "/expos?search=" }) {
  // Published themes take priority over the built-in search shortcuts.
  const track = useRef(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  const themes = new Map();
  const names = [
    ...expos.map(({ theme }) => theme),
    ...categories.map(({ name }) => name),
  ];
  for (const name of names) {
    const theme = name?.trim();
    if (!theme || themes.has(theme.toLowerCase())) continue;
    themes.set(theme.toLowerCase(), theme);
  }

  const list = [...themes.values()];
  const trackKey = list.join("|");
  function updateEdges() {
    const row = track.current;
    setEdges({
      start: row.scrollLeft < 2,
      end: row.scrollLeft + row.clientWidth >= row.scrollWidth - 2,
    });
  }
  useEffect(() => {
    const row = track.current;
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(updateEdges)
        : null;
    observer?.observe(row);
    row.addEventListener("scroll", updateEdges);
    return () => {
      observer?.disconnect();
      row.removeEventListener("scroll", updateEdges);
    };
  }, [trackKey]);
  function slide(direction) {
    const row = track.current;
    const step = row.children[1].offsetLeft - row.children[0].offsetLeft;
    row.scrollBy({ left: direction * step });
  }
  return (
    <nav
      tabIndex={-1}
      id="themes"
      aria-label="Explore by theme"
      className="theme-strip relative min-w-0"
    >
      <div
        key={trackKey}
        ref={track}
        className="theme-track flex snap-x snap-mandatory gap-2 overflow-x-auto motion-safe:scroll-smooth"
      >
        {list.map((theme, index) => {
          const Icon = themeIcon(theme);
          return (
            <Link
              key={theme}
              to={searchPath + encodeURIComponent(theme)}
              className="group flex min-h-28 shrink-0 snap-start flex-col items-center justify-center gap-2.5 rounded-[24px] px-1 py-4 text-center font-semibold tracking-tight wrap-anywhere"
              style={tileStyle(index)}
            >
              <Icon
                aria-hidden="true"
                strokeWidth={1.7}
                className="size-7 motion-safe:transition-transform motion-safe:group-hover:scale-110"
              />
              {theme}
            </Link>
          );
        })}
      </div>
      <button
        type="button"
        aria-label="Previous themes"
        disabled={edges.start}
        onClick={() => slide(-1)}
        className="theme-arrow left-0 -translate-x-1/3"
      >
        <FiArrowLeft aria-hidden="true" />
      </button>
      <button
        type="button"
        aria-label="Next themes"
        disabled={edges.end}
        onClick={() => slide(1)}
        className="theme-arrow right-0 translate-x-1/3"
      >
        <FiArrowRight aria-hidden="true" />
      </button>
    </nav>
  );
}
