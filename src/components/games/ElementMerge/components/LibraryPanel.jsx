import { useMemo, useState } from "react";
import ElementToken from "./ElementToken.jsx";
import { getElement } from "../data/elements.js";
import { CHAPTERS } from "../data/chapters.js";
import { ERAS } from "../data/eras.js";
import { translateGameText } from "../../../../i18n/activeGameText.js";

const TABS = [
  { id: "all", label: "All" },
  { id: "recent", label: "Recent" },
  { id: "favorites", label: "Favorites" },
];

/**
 * The element inventory: search (matches the shown, possibly translated,
 * name), category filter (by era, then chapter), All / Recent / Favorites.
 * A pointerdown is handed to the Workspace, which decides between a drag
 * (spawn onto the world) and a tap (select for tap-to-combine).
 */
export default function LibraryPanel({ discoveredIds, favorites, recentIds, pickedId, highlightIds = [], onToggleFavorite, onSpawnPointerDown }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [tab, setTab] = useState("all");

  const favSet = useMemo(() => new Set(favorites), [favorites]);
  const hiSet = useMemo(() => new Set(highlightIds), [highlightIds]);

  const items = useMemo(() => {
    let ids = discoveredIds;
    if (tab === "recent") ids = recentIds;
    else if (tab === "favorites") ids = discoveredIds.filter((id) => favSet.has(id));
    const q = query.trim().toLowerCase();
    const era = ERAS.find((e) => e.id === category);
    return ids
      .map((id) => getElement(id))
      .filter(Boolean)
      .filter((el) => (category === "all" ? true : era ? era.chapters.includes(el.chapter) : category === "rare" ? el.rare : el.chapter === category))
      .filter((el) => (q ? el.name.toLowerCase().includes(q) || translateGameText(el.name).toLowerCase().includes(q) : true));
  }, [discoveredIds, recentIds, favSet, tab, category, query]);

  return (
    <div className="em-library">
      <div className="em-library__search">
        <svg viewBox="0 0 24 24" className="em-library__search-icon" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" />
        </svg>
        <input type="text" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search elements…" aria-label="Search elements" />
      </div>

      <div className="em-library__row">
        <div className="em-library__tabs" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={`em-chip${tab === t.id ? " em-chip--active" : ""}`} onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          ))}
        </div>
        <select className="em-select" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
          <option value="all">All categories</option>
          <optgroup label="Eras">
            {ERAS.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </optgroup>
          <optgroup label="Chapters">
            {CHAPTERS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </optgroup>
          <option value="rare">Rare</option>
        </select>
      </div>

      <div className="em-library__grid">
        {items.length === 0 && <p className="em-library__empty">{tab === "favorites" && !query ? "Star elements to keep them here." : "No elements found."}</p>}
        {items.map((el) => (
          <div key={el.id} className={`em-library__cell${pickedId === el.id ? " em-library__cell--picked" : ""}${hiSet.has(el.id) ? " em-library__cell--hint" : ""}`}>
            <ElementToken
              elementId={el.id}
              variant="library"
              onPointerDown={(e) => onSpawnPointerDown(el.id, e)}
            />
            <button
              type="button"
              className={`em-library__fav-btn${favSet.has(el.id) ? " em-library__fav-btn--on" : ""}`}
              onClick={() => onToggleFavorite(el.id)}
              aria-label={favSet.has(el.id) ? "Unfavorite" : "Favorite"}
              title={favSet.has(el.id) ? "Unfavorite" : "Favorite"}
            >
              ★
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
