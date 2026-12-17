import { useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import styles from "./managed-public.module.css";

type CourseOption = { id: string; label: string };
export type CourseOptionGroup = { label?: string; options: CourseOption[] };

const searchText = (value: string) =>
  value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

export function CourseChoice({
  id, label, value, placeholder, groups, open, onOpenChange, onSelect, searchLabel, invalid,
}: {
  id: string;
  label: string;
  value: string;
  placeholder: string;
  groups: CourseOptionGroup[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (value: string) => void;
  searchLabel?: string;
  invalid?: boolean;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const selected = groups.flatMap((group) => group.options).find((option) => option.id === value);

  function close() {
    onOpenChange(false);
    trigger.current?.focus();
  }

  return (
    <div className={styles.field} role="group" aria-labelledby={`${id}-label`} onKeyDown={(event) => {
      if (open && event.key === "Escape") {
        event.preventDefault();
        close();
      }
    }}>
      <span id={`${id}-label`}>{label}</span>
      <button
        id={id}
        ref={trigger}
        type="button"
        className={`${styles.input} ${styles.courseChoiceTrigger}`}
        aria-expanded={open}
        aria-controls={`${id}-options`}
        aria-labelledby={`${id}-label ${id}-value`}
        data-invalid={invalid || undefined}
        aria-describedby={invalid ? "managed-form-error" : undefined}
        onClick={() => onOpenChange(!open)}
      >
        <span id={`${id}-value`}>{selected?.label ?? placeholder}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      <div id={`${id}-options`} className={styles.courseChoicePanel} hidden={!open}>
        {open && <CourseChoiceOptions
          groups={groups}
          value={value}
          searchLabel={searchLabel}
          onSelect={(option) => { onSelect(option); close(); }}
        />}
      </div>
    </div>
  );
}

function CourseChoiceOptions({ groups, value, searchLabel, onSelect }: {
  groups: CourseOptionGroup[];
  value: string;
  searchLabel?: string;
  onSelect: (value: string) => void;
}) {
  const [search, setSearch] = useState("");
  const query = searchText(search);
  const results = groups.map((group) => ({
    ...group,
    options: group.options.filter((option) => !query || searchText(option.label).includes(query)),
  })).filter((group) => group.options.length > 0);

  return <>
    {searchLabel && <input
      className={styles.input}
      type="search"
      aria-label={searchLabel}
      placeholder={searchLabel}
      autoComplete="off"
      value={search}
      onChange={(event) => setSearch(event.target.value)}
      onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }}
    />}
    <div className={styles.courseChoiceOptions}>
      {results.length === 0 && <p role="status">{query ? "Aucun résultat." : "Aucun choix disponible."}</p>}
      {results.map((group) => (
        <ul key={group.label ?? "choices"} aria-label={group.label}>
          {group.label && <li className={styles.courseChoiceHeading} aria-hidden="true">{group.label}</li>}
          {group.options.map((option) => (
            <li key={option.id}>
              <button type="button" aria-pressed={value === option.id} onClick={() => onSelect(option.id)}>
                {option.label}
                {value === option.id && <Check size={15} aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ul>
      ))}
    </div>
  </>;
}
