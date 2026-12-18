"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, List } from "lucide-react";
import styles from "./information.module.css";

export function SectionIndex({ items }: { items: { id: string; title: string }[] }) {
  const [active, setActive] = useState(items[0]?.id);
  const mobile = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const sections = items.map(({ id }) => document.getElementById(id));
    let frame = 0;
    function measure() {
      frame = 0;
      let current = items[0]?.id;
      for (const section of sections) {
        if (section && section.getBoundingClientRect().top <= window.innerHeight * .3) current = section.id;
      }
      setActive(current);
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(measure);
    }
    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
    };
  }, [items]);

  const links = <ol>{items.map(({ id, title }, index) => (
    <li key={id}>
      <a href={"#" + id} aria-current={active === id ? "location" : undefined}
        onClick={() => { if (mobile.current) mobile.current.open = false; }}>
        <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>{title}
      </a>
    </li>
  ))}</ol>;
  return (
    <nav className={styles.index} aria-label="Sommaire">
      <div><p><List size={18} aria-hidden="true" />Sommaire</p>{links}</div>
      <details ref={mobile}>
        <summary><List size={18} aria-hidden="true" />Sommaire<ChevronDown size={17} aria-hidden="true" /></summary>
        {links}
      </details>
    </nav>
  );
}
