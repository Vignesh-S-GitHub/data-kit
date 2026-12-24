import {
  lazy,
  Suspense,
  useState,
  useEffect,
  useRef,
  type ComponentType,
} from "react";
import { createRoot } from "react-dom/client";
import {
  type LucideIcon,
  Search,
  Star,
  Sun,
  Moon,
  Monitor,
  Settings,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  X,
  Maximize,
  Minimize,
  FileDiff,
  Database,
  Regex,
  CalendarClock,
  Braces,
  ListFilter,
  Layers,
  Columns2,
  ArrowLeftRight,
  Clock3,
} from "lucide-react";
import "@fontsource-variable/inter/index.css";
import "./style.css";
import "./motion.css";
const text = () => import("./Text"),
  data = () => import("./Data"),
  time = () => import("./Time");
function tool(
  id: string,
  name: string,
  desc: string,
  icon: LucideIcon,
  color: string,
  load: () => Promise<ComponentType>,
) {
  return {
    id,
    name,
    desc,
    icon,
    color,
    View: lazy(async () => ({ default: await load() })),
  };
}
const tools = [
  tool(
    "compare",
    "Text Compare",
    "Highlight added, removed and changed lines.",
    FileDiff,
    "green",
    async () => (await text()).TextCompare,
  ),
  tool(
    "sql",
    "SQL Formatter",
    "Format SQL with consistent indentation and keyword casing.",
    Database,
    "purple",
    async () => (await data()).SqlFormatter,
  ),
  tool(
    "regex",
    "Regex Tester",
    "Test regular expressions and inspect matches and groups.",
    Regex,
    "blue",
    async () => (await text()).RegexTester,
  ),
  tool(
    "time",
    "Date & Time Converter",
    "Convert UTC, IST and epoch timestamps or calculate durations.",
    CalendarClock,
    "orange",
    async () => (await time()).DateTime,
  ),
  tool(
    "json",
    "JSON Formatter",
    "Format, validate and explore JSON in a tree view.",
    Braces,
    "red",
    async () => (await data()).JsonFormatter,
  ),
  tool(
    "transform",
    "Text & List Transformer",
    "Clean text, remove duplicates, sort and join lists.",
    ListFilter,
    "teal",
    async () => (await text()).Transformer,
  ),
  tool(
    "in",
    "SQL IN Clause Generator",
    "Turn a column of values into an SQL IN clause or Python list.",
    Layers,
    "gold",
    async () => (await data()).InClause,
  ),
  tool(
    "schema",
    "List & Schema Compare",
    "Find missing values and changed column types.",
    Columns2,
    "indigo",
    async () => (await text()).SchemaCompare,
  ),
  tool(
    "convert",
    "Data Format Converter",
    "Convert CSV, JSON, YAML and Markdown tables.",
    ArrowLeftRight,
    "purple",
    async () => (await data()).Converter,
  ),
  tool(
    "cron",
    "Cron Generator & Translator",
    "Build cron expressions and check upcoming runs.",
    Clock3,
    "green",
    async () => (await time()).Cron,
  ),
];
type Tool = (typeof tools)[number];
const find = (id: string) => tools.find((t) => t.id === id);
const route = () => find(location.hash.slice(1))?.id || "";
function usePref(key: string, initial: string[]) {
  const [state, set] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("dk-" + key) || "null");
      if (Array.isArray(saved)) return saved;
    } catch {}
    return initial;
  });
  useEffect(() => {
    try {
      localStorage.setItem("dk-" + key, JSON.stringify(state));
    } catch {}
  }, [state, key]);
  return [state, set] as const;
}
const clocks = ["UTC", "Asia/Kolkata"].map(
  (timeZone) =>
    new Intl.DateTimeFormat("en-GB", { timeZone, timeStyle: "medium" }),
);
function Clocks() {
  const [now, set] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden) set(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <a className="clocks" href="#time" title="Open Quick time">
      {clocks.map((clock, i) => {
        const value = clock.format(now);
        const Icon =
          +value.slice(0, 2) >= 6 && +value.slice(0, 2) < 18 ? Sun : Moon;
        return (
          <span key={i}>
            <Icon />
            {i ? "IST" : "UTC"}{" "}
            <time>
              {value.slice(0, 6)}
              <b key={value}>{value.slice(6)}</b>
            </time>
          </span>
        );
      })}
    </a>
  );
}
function Brand() {
  return (
    <a href="#home" className="brand">
      <svg viewBox="0 0 50 36">
        <path
          fill="currentColor"
          d="M0 1h8a17 17 0 010 34H0zM26 15 36 1h13L36 18l13 17H36L26 21z"
        />
      </svg>
      DATAKIT
    </a>
  );
}
function App() {
  const [id, setId] = useState(route),
    current = find(id);
  const [tabs, setTabs] = useState(() => [route()].filter(Boolean));
  const [fav, setFav] = usePref("favorites", ["compare", "sql"]),
    [recent, setRecent] = usePref("recent", []),
    [theme, setTheme] = usePref("theme", ["System"]);
  const [filter, setFilter] = useState("All tools"),
    [query, setQuery] = useState(""),
    [collapsed, collapse] = useState(false),
    [full, expand] = useState(false);
  const modal = useRef<HTMLDialogElement>(null),
    [mode, setMode] = useState("Search tools");

  function show(name: string) {
    setMode(name);
    setQuery("");
    modal.current?.showModal();
    requestAnimationFrame(() => modal.current?.querySelector("input")?.focus());
  }
  function go(next = "") {
    modal.current?.close();
    setQuery("");
    expand(false);
    location.hash = next || "home";
  }
  useEffect(() => {
    function sync() {
      const next = route();
      setId(next);
      setQuery("");
      expand(false);
      modal.current?.close();
      if (next) {
        setFilter("All tools");
        setTabs((old) => (old.includes(next) ? old : [...old, next]));
        setRecent((old) =>
          [next, ...old.filter((n) => n !== next)].slice(0, 10),
        );
      }
      window.scrollTo(0, 0);
    }
    function key(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        show("Search tools");
      }
      if (e.key === "Escape" && !modal.current?.open) expand(false);
    }
    sync();
    window.addEventListener("hashchange", sync);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("keydown", key);
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme[0];
  }, [theme]);
  useEffect(() => {
    document.title = "DATAKIT · " + (current?.name || "Toolbox");
    document
      .querySelector(".tabs .active")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [current]);
  const themes = (
    <div className="themes">
      {[Sun, Moon, Monitor].map((Icon, i) => {
        const name = ["Light", "Dark", "System"][i];
        return (
          <button
            key={name}
            title={name}
            aria-pressed={theme[0] === name}
            onClick={() => setTheme([name])}
          >
            <Icon />
            <span>{name}</span>
          </button>
        );
      })}
    </div>
  );
  function star(t: Tool) {
    const yes = fav.includes(t.id);
    return (
      <button
        className="star"
        aria-pressed={yes}
        title={(yes ? "Unfavorite " : "Favorite ") + t.name}
        onClick={() =>
          setFav(yes ? fav.filter((f) => f !== t.id) : [...fav, t.id])
        }
      >
        <Star fill={yes ? "currentColor" : "none"} />
      </button>
    );
  }
  const matches = tools.filter((t) =>
    query
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .every((q) =>
        (t.name + " " + t.desc + " " + t.id).toLowerCase().includes(q),
      ),
  );
  const visible =
    filter === "All tools"
      ? matches
      : (filter === "Recent" ? recent : fav).flatMap((n) =>
          matches.filter((t) => t.id === n),
        );
  function search(home = false) {
    const count = (home ? visible : matches).length;
    return (
      <label className="search">
        <Search />
        <input
          type="search"
          placeholder={
            home ? "Search tools by name or utility…" : "Search tools…"
          }
          aria-label="Search tools"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            const first = (home ? visible : matches)[0];
            if (e.key === "Enter" && first) go(first.id);
          }}
        />
        {query ? (
          <small className="match-count" role="status">
            {count} {count === 1 ? "tool" : "tools"}
          </small>
        ) : (
          <kbd>Ctrl K</kbd>
        )}
      </label>
    );
  }
  function list(items: Tool[]) {
    return (
      <nav>
        {items.map((t) => (
          <button
            key={t.id}
            className={id === t.id ? "active" : ""}
            onClick={() => go(t.id)}
          >
            <t.icon />
            {t.name}
          </button>
        ))}
        {!items.length && <p>No matching tools</p>}
      </nav>
    );
  }
  const settings = (
    <button title="Settings" onClick={() => show("Settings")}>
      <Settings />
    </button>
  );
  return (
    <div className={"shell " + (full ? "full" : "")}>
      {current && !collapsed && !full && (
        <aside>
          <header>
            <Brand />
            <button title="Collapse sidebar" onClick={() => collapse(true)}>
              <PanelLeftClose />
            </button>
          </header>
          <button className="search" onClick={() => show("Search tools")}>
            <Search />
            Search tools<kbd>Ctrl K</kbd>
          </button>
          <small>ALL TOOLS</small>
          {list(tools)}
          {themes}
          <button onClick={() => show("Settings")}>
            <Settings />
            Settings
          </button>
        </aside>
      )}
      <main>
        <header
          className={"top " + (current && !collapsed ? "desktopHidden" : "")}
        >
          <button
            className="mobile"
            title="Open navigation"
            onClick={() => show("Toolbox")}
          >
            <Menu />
          </button>
          {current && (
            <button
              className="desktop"
              title="Expand sidebar"
              onClick={() => collapse(false)}
            >
              <PanelLeftOpen />
            </button>
          )}
          <Brand />
          {themes}
          {settings}
        </header>
        <div className="tabs">
          <button className={!id ? "active" : ""} onClick={() => go()}>
            Toolbox
          </button>
          {tabs.map((n) => (
            <div key={n} className={n === id ? "active" : ""}>
              <button onClick={() => go(n)}>{find(n)?.name}</button>
              <button
                title={"Close " + find(n)?.name}
                onClick={() => {
                  const rest = tabs.filter((x) => x !== n);
                  setTabs(rest);
                  if (n === id) go(rest.at(-1));
                }}
              >
                <X />
              </button>
            </div>
          ))}
          <button title="Open tool" onClick={() => show("Search tools")}>
            <Plus />
          </button>
        </div>
        {!current ? (
          <div className="home">
            <div className="heading">
              <div className="home-title">
                <h1>Toolbox</h1>
                <Clocks />
              </div>
              <div className="filters">
                {["All tools", "Favorites", "Recent"].map((f) => (
                  <button
                    key={f}
                    aria-pressed={filter === f}
                    onClick={() => setFilter(f)}
                  >
                    {f}{" "}
                    <span className="filter-count" aria-hidden="true">
                      {f === "Favorites"
                        ? fav.length
                        : f === "Recent"
                          ? recent.length
                          : tools.length}
                    </span>
                  </button>
                ))}
              </div>
            </div>
            {search(true)}
            <div className="grid">
              {visible.map((t) => (
                <div key={t.id} className="tile">
                  <button onClick={() => go(t.id)}>
                    <span className={"badge " + t.color}>
                      <t.icon />
                    </span>
                    <span>
                      <strong>{t.name}</strong>
                      <span>{t.desc}</span>
                    </span>
                  </button>
                  {star(t)}
                </div>
              ))}
            </div>
            {!visible.length && (
              <p>
                {query
                  ? "No matches. Try another search."
                  : filter === "Recent"
                    ? "Open a tool to see it here."
                    : "Star a tool to add it here."}{" "}
                <button
                  onClick={() => {
                    setFilter("All tools");
                    setQuery("");
                  }}
                >
                  Show all tools
                </button>
              </p>
            )}
            <footer>
              <span>Local processing · Your data stays on this device</span>
            </footer>
          </div>
        ) : (
          <div className="heading work">
            <current.icon />
            <h1>{current.name}</h1>
            {star(current)}
            <button
              title={full ? "Exit focus mode" : "Focus mode"}
              onClick={() => expand(!full)}
            >
              {full ? <Minimize /> : <Maximize />}
            </button>
          </div>
        )}
        {tabs.map((n) => {
          const View = find(n)!.View;
          return (
            <div className="workspace" hidden={n !== id} key={n}>
              <Suspense fallback="Loading…">
                <View />
              </Suspense>
            </div>
          );
        })}
      </main>
      <dialog
        ref={modal}
        onClose={() => setQuery("")}
        onClick={(e) => {
          if (e.target === modal.current) modal.current.close();
        }}
      >
        <section>
          <header>
            <strong>{mode}</strong>
            <button title="Close" onClick={() => modal.current?.close()}>
              <X />
            </button>
          </header>
          {mode === "Settings" ? (
            <>
              <p>Appearance</p>
              {themes}
              <p>
                Favorites, theme and recent tool names are stored in this
                browser. Closing a tool clears its input.
              </p>
              <button onClick={() => setRecent([])} disabled={!recent.length}>
                Clear recent tools
              </button>
            </>
          ) : (
            <>
              {search()}
              {list(matches)}
              {mode === "Toolbox" && themes}
            </>
          )}
        </section>
      </dialog>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
