import { useState } from "react";
import { FiSearch, FiSliders } from "react-icons/fi";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Input from "../common/Input.jsx";

export default function ExpoSearch({ inCatalog }) {
  const [draft, setDraft] = useState("");
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const search = inCatalog ? (params.get("search") || "").slice(0, 100) : draft;

  function searchParams(value) {
    const next = new URLSearchParams(inCatalog ? params : "");
    if (value) next.set("search", value);
    else next.delete("search");
    next.delete("page");
    return next;
  }

  function handleChange(event) {
    const value = event.target.value;
    if (inCatalog) setParams(searchParams(value), { replace: true });
    else setDraft(value);
  }

  const results = {
    pathname: "/expos",
    search: searchParams(search.trim()).toString(),
  };

  return (
    <form
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        navigate(results, { replace: inCatalog });
      }}
      className="order-last flex h-14 w-full items-center rounded-full bg-surface px-2 text-ink focus-within:ring-2 focus-within:ring-accent lg:order-none lg:ml-auto lg:max-w-[540px] lg:flex-1"
    >
      <button
        type="submit"
        aria-label="Explore expos"
        title="Search expos"
        className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-hover"
      >
        <FiSearch size={23} strokeWidth={1.6} aria-hidden="true" />
      </button>
      <span className="mx-1 h-6 w-px shrink-0 bg-line sm:mx-3" />
      <Input
        id={inCatalog ? "expo-search" : "home-search"}
        type="search"
        aria-label={
          inCatalog
            ? "Search expos by title, theme, venue or city"
            : "Search expos"
        }
        placeholder="Search for expos"
        value={search}
        maxLength={100}
        onChange={handleChange}
        className="min-w-0 flex-1 border-0! bg-transparent! px-1! focus-visible:outline-none!"
      />
      <Link
        to={{ ...results, hash: "#filters" }}
        aria-label="Expo filters"
        title="Expo filters"
        className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-hover"
      >
        <FiSliders size={20} strokeWidth={1.6} aria-hidden="true" />
      </Link>
    </form>
  );
}
