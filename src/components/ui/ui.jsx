import { useEffect, useRef } from "react";
import { themes } from "../../data/collection.js";
import { PLACES } from "../../lib/router.js";
import { playUi } from "../../lib/sound.js";
import { Icon, ThemeIcon } from "../icons.jsx";
import styles from "./ui.module.css";

// The parts every page is made of. A page should not need a button, a tab or a filter of
// its own.

const join = (...names) => names.filter(Boolean).join(" ");

export function Button({ primary, small, on, className, ...rest }) {
  return <button type="button" className={join(styles.btn, primary && styles.primary, small && styles.small, on && styles.on, className)} {...rest} />;
}

// The top of every page: the pages of this place as tabs, the open one being the title, and
// whatever the page adds on the right
export function PageHeader({ route, children }) {
  const place = PLACES.find(entry => entry.pages.some(page => page.route === route));
  return (
    <header className={styles.header}>
      <nav className={styles.pages} aria-label={place.label}>
        {place.pages.map(page =>
          page.route === route ? (
            <h1 key={page.route} className={join(styles.page, styles.current)}>
              <span>{page.label}</span>
            </h1>
          ) : (
            <a key={page.route} className={styles.page} href={`#/${page.route}`} data-sound="slide">
              <span>{page.label}</span>
            </a>
          )
        )}
      </nav>
      {children && <div className={styles.tools}>{children}</div>}
    </header>
  );
}

// A row of choices where one is on: a filter, a rarity, a viewing mode.
// options: [{ key, label, count?, icon? }]
// With `icons`, a phone shows only those.
export function FilterBar({ label, options, value, onChange, icons }) {
  return (
    <div className={join(styles.filters, icons && styles.filtersIcons)} role="group" aria-label={label}>
      {options.map(option => (
        <button key={option.key} type="button" aria-pressed={option.key === value} onClick={() => onChange(option.key)}>
          {option.icon && <Icon name={option.icon} size={18} />}
          <span>{option.label}</span>
          {option.count !== undefined && <small>{option.count}</small>}
        </button>
      ))}
    </div>
  );
}

// "All" and the themes, by icon, the open one with its name and a count. Q and E step
// through them from anywhere on the page.
//   only     the keys of the themes to offer, all of them if left out
//   countOf  what to write under a theme's name
export function ThemeTabs({ value, onChange, only, countOf, all = true }) {
  const list = useRef(null);
  const tabs = [...(all ? [{ key: "all", name: "All", icon: null }] : []), ...themes.filter(theme => !only || only.includes(theme.key))];
  const index = Math.max(0, tabs.findIndex(tab => tab.key === value));

  const step = useRef(null);
  step.current = delta => {
    const next = (index + delta + tabs.length) % tabs.length;
    playUi("slide", { side: delta });
    onChange(tabs[next].key);
  };

  useEffect(() => {
    const onKeyDown = event => {
      if (event.target.matches?.("input, textarea, select, [contenteditable]") || event.ctrlKey || event.metaKey || event.altKey) return;
      if (document.querySelector("dialog[open]")) return;
      const key = event.key.toLowerCase();
      if (key === "q") step.current(-1);
      if (key === "e") step.current(1);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // on a phone the row scrolls: keep the open tab in sight, without moving the page
  useEffect(() => {
    const row = list.current;
    const tab = row?.querySelector("[aria-pressed='true']");
    if (tab) row.scrollTo({ left: tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2, behavior: "smooth" });
  }, [value]);

  return (
    <div className={styles.themes}>
      <kbd aria-hidden="true">Q</kbd>
      <div ref={list} className={styles.themeRow} role="group" aria-label="Theme">
        {tabs.map((tab, i) => {
          const current = i === index;
          return (
            <button
              key={tab.key}
              type="button"
              aria-pressed={current}
              aria-label={tab.name}
              title={tab.name}
              data-sound="none"
              onClick={() => {
                if (current) return;
                playUi("slide", { side: i > index ? 1 : -1 });
                onChange(tab.key);
              }}
              style={tab.accent ? { "--theme-accent": tab.accent } : undefined}
            >
              {tab.icon ? <ThemeIcon name={tab.icon} size={22} /> : <Icon name="collection" size={22} />}
              {current && (
                <span className={styles.themeName}>
                  {tab.name}
                  {countOf && <small>{countOf(tab.key)}</small>}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <kbd aria-hidden="true">E</kbd>
    </div>
  );
}

// What is in front of everything else: a box in the middle of a wide screen, a sheet that
// slides up on a phone. The browser's own dialog keeps the focus inside and closes on Esc.
export function Sheet({ label, onClose, children, wide }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);
  const close = () => {
    playUi("back");
    onClose();
  };
  return (
    <dialog
      ref={ref}
      className={join(styles.sheet, wide && styles.sheetWide)}
      aria-label={label}
      onCancel={event => {
        event.preventDefault();
        close();
      }}
      onClick={event => event.target === ref.current && close()}
    >
      <div className={styles.sheetBody}>
        <button type="button" className={styles.close} aria-label="Close" data-sound="none" onClick={close}>
          <Icon name="close" size={20} />
        </button>
        {children}
      </div>
    </dialog>
  );
}

// A thin gold bar for how far along something is
export function Progress({ have, total, label }) {
  const share = total ? (have / total) * 100 : 0;
  return (
    <span className={styles.progress} role="img" aria-label={label ?? `${have} of ${total}`}>
      <span style={{ width: `${share}%` }} />
    </span>
  );
}

// The keys that work on this page, along the bottom as in the games
export function KeyHints({ hints, children }) {
  return (
    <footer className={styles.hints}>
      <div className={styles.hintsText} aria-live="polite">{children}</div>
      {hints.map(([keys, text]) => (
        <span key={text}>
          {keys.split(" ").map(key => <kbd key={key}>{key}</kbd>)}
          {text}
        </span>
      ))}
    </footer>
  );
}

// The theme's picture behind a page or a panel, cross-fading when the theme changes
export function Backdrop({ theme, className }) {
  const previous = useRef({ shown: null, last: null });
  if (previous.current.shown?.key !== theme?.key) previous.current = { shown: theme, last: previous.current.shown };
  const { last } = previous.current;
  const layer = (entry, isNew) => (
    <span
      key={entry.key}
      className={join(styles.backdropLayer, isNew && styles.backdropNew)}
      style={{ ...(entry.accent ? { "--theme-accent": entry.accent } : {}), ...(entry.art ? { "--theme-art": `url("${entry.art}")` } : {}) }}
    />
  );
  return (
    <span className={join(styles.backdrop, className)} aria-hidden="true">
      {last && layer(last, false)}
      {theme && layer(theme, true)}
    </span>
  );
}
