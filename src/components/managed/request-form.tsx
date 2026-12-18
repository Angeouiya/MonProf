"use client";
import { formatFCFA as money } from "@/lib/format";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, BookOpen, BriefcaseBusiness, Check, ChevronDown, Home, Monitor } from "lucide-react";
import { TEACHER_JOURNEY_CONFIG, TEACHER_JOURNEYS, type TeacherJourney } from "@/lib/teacher-journeys";
import type { ManagedSchoolSubject } from "@/lib/managed-school-subjects";
import {
  MANAGED_CLASSES,
  MANAGED_PARENT_TERMS,
  MANAGED_PROFESSIONAL_CLASS,
  MANAGED_TERMS_VERSION,
  managedInstallments,
  managedPrice,
  managedSlots,
} from "@/lib/managed-courses-core";
import styles from "./managed-public.module.css";
import { ManagedCountryFlag } from "./country-flag";
import { CourseChoice } from "./course-choice";
import { defaultManagedWeeklySlots, managedWeeklySessions, orderedManagedSessions, MANAGED_MAX_SESSIONS, MANAGED_MAX_WEEKS, MANAGED_MAX_WEEKLY_SLOTS, MANAGED_WEEK_DAYS, type ManagedScheduleRule, type ManagedWeeklySlot } from "@/lib/managed-course-schedule";

const steps = ["Cours", "Séances", "Contact"];
const classOptions = [{ options: MANAGED_CLASSES.map((level) => ({ id: level, label: level })) }];
const subjectControlId = "managed-subject-choice";
type ValidatedControl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

export function ManagedRequestForm({
  subjects,
  admin = false,
  initialJourney = "ivoirien",
}: {
  subjects: ManagedSchoolSubject[];
  admin?: boolean;
  initialJourney?: TeacherJourney;
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [step, setStep] = useState(0);
  const [journey, setJourney] = useState(initialJourney);
  const [schoolClass, setSchoolClass] = useState<string>(MANAGED_CLASSES[0]);
  const [subjectId, setSubjectId] = useState("");
  const [openChoice, setOpenChoice] = useState<"class" | "subject" | null>(null);
  const [count, setCount] = useState("4");
  const [customInitialized, setCustomInitialized] = useState(false);
  const [scheduleMode, setScheduleMode] = useState<"WEEKLY" | "DATES">("WEEKLY");
  const [frequency, setFrequency] = useState(1);
  const [weeks, setWeeks] = useState(4);
  const [weeklySlots, setWeeklySlots] = useState<ManagedWeeklySlot[]>(() => defaultManagedWeeklySlots(1, ""));
  const [templateEdited, setTemplateEdited] = useState(false);
  const [startDate, setStartDate] = useState("");
  const [dates, setDates] = useState<Record<number, { date?: string; time?: string }>>({});
  const [cadence, setCadence] = useState("MONTHLY");
  const [format, setFormat] = useState("HOME");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reference, setReference] = useState("");
  const [contractPath, setContractPath] = useState("");
  const [clientKey] = useState(() => crypto.randomUUID());
  const professional = journey === "professionnel";
  const className = professional ? MANAGED_PROFESSIONAL_CLASS : schoolClass;
  const number = scheduleMode === "WEEKLY" ? frequency * weeks : Number(count);
  const validCount = Number.isInteger(number) && number >= 1 && number <= MANAGED_MAX_SESSIONS;
  const price = managedPrice(journey, className, validCount ? number : 4);
  const availableSubjects = subjects.filter((subject) => subject.programmes.includes(`${journey}:${className}`));
  const selectedSubject = availableSubjects.find((subject) => subject.id === subjectId);
  const subjectLabel = TEACHER_JOURNEY_CONFIG[journey].subjectLabel;
  const subjectPrompt = professional ? "Choisir une compétence" : "Choisir une matière";
  const subjectOptions = professional
    ? [{ options: availableSubjects }]
    : [
        { label: "Matières", options: availableSubjects.filter((subject) => subject.kind === "SUBJECT") },
        { label: "Préparation aux examens", options: availableSubjects.filter((subject) => subject.kind === "EXAM") },
      ];
  const schedule: ManagedScheduleRule = scheduleMode === "WEEKLY"
    ? { mode: "WEEKLY", startDate, weeks, weeklySlots }
    : { mode: "DATES" };
  let sessions: { date: string; time: string }[] = [];
  let scheduleError = "";
  if (schedule.mode === "WEEKLY" && startDate) {
    try { sessions = managedWeeklySessions(schedule); }
    catch (failure) { scheduleError = failure instanceof Error ? failure.message : "Vérifiez le planning."; }
  } else if (schedule.mode === "DATES") {
    sessions = Array.from({ length: validCount ? number : 0 }, (_, index) => ({ date: dates[index]?.date ?? "", time: dates[index]?.time ?? "16:00" }));
    if (sessions.length && sessions.every((session) => session.date && session.time)) {
      try { orderedManagedSessions(sessions); }
      catch (failure) { scheduleError = failure instanceof Error ? failure.message : "Vérifiez les dates."; }
    }
  }
  const installments = sessions.length > 0 && sessions.every((session) => session.date)
    ? managedInstallments(sessions.map((session) => ({ date: session.date, amount: price.perSession })), cadence)
    : [];

  function chooseScheduleMode(mode: "WEEKLY" | "DATES", copyCurrent = false) {
    if (mode === "DATES" && scheduleMode === "WEEKLY" && (!customInitialized || copyCurrent)) {
      setCount(String(number));
      setDates(Object.fromEntries(sessions.map((session, index) => [index, session])));
      setCustomInitialized(true);
    }
    setScheduleMode(mode);
    setError("");
  }
  function changeFrequency(value: number) {
    const defaults = defaultManagedWeeklySlots(value, startDate);
    setFrequency(value);
    setWeeklySlots((previous) => {
      if (!templateEdited) return defaults;
      const next = previous.slice(0, value);
      const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
      const candidates = [...defaults, ...MANAGED_WEEK_DAYS.flatMap((day) => ["16:00", "10:00", "08:00", "12:00", "14:00", "18:00", "20:00"].map((time) => ({ dayOfWeek: day.value, time })))];
      for (const candidate of candidates) {
        if (next.length >= value) break;
        if (!next.some((item) => item.dayOfWeek === candidate.dayOfWeek && Math.abs(minutes(item.time) - minutes(candidate.time)) < 120)) next.push(candidate);
      }
      return next;
    });
  }

  function showStep(next: number) {
    setStep(next);
    setError("");
    setOpenChoice(null);
    requestAnimationFrame(() => {
      const heading = formRef.current?.querySelector<HTMLElement>(`[data-form-step="${next}"] h2`);
      heading?.focus({ preventScroll: true });
      formRef.current?.scrollIntoView({ behavior: "instant", block: "start" });
    });
  }
  function validateStep(index: number) {
    if (index === 0 && !selectedSubject) {
      setStep(0);
      setOpenChoice("subject");
      setError(professional ? "Choisissez une compétence pour continuer." : "Choisissez une matière pour continuer.");
      requestAnimationFrame(() => formRef.current?.querySelector<HTMLButtonElement>(`#${subjectControlId}`)?.focus());
      return false;
    }
    const controls = formRef.current?.querySelectorAll<ValidatedControl>(`[data-form-step="${index}"] input, [data-form-step="${index}"] select, [data-form-step="${index}"] textarea`);
    const invalid = controls && Array.from(controls).find((control) => !control.checkValidity());
    if (!invalid) {
      if (index === 1 && (scheduleError || sessions.length !== number)) {
        setStep(1);
        setError(scheduleError || "Choisissez toutes les dates du planning.");
        return false;
      }
      if (index === 1) {
        try { managedSlots({ sessions, schedule }); }
        catch (failure) { setStep(1); setError(failure instanceof Error ? failure.message : "Vérifiez le planning."); return false; }
      }
      return true;
    }
    setStep(index);
    requestAnimationFrame(() => {
      // A required field may be inside an optional dates disclosure.
      const disclosure = invalid.closest("details");
      if (disclosure) disclosure.open = true;
      invalid.focus();
      invalid.reportValidity();
    });
    return false;
  }
  function nextStep() {
    if (validateStep(step)) showStep(Math.min(2, step + 1));
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (step < 2) { nextStep(); return; }
    for (let index = 0; index < 3; index++) if (!validateStep(index)) return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    try {
      const response = await fetch(admin ? "/api/admin/managed-courses" : "/api/managed-courses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientKey, termsVersion: MANAGED_TERMS_VERSION,
          parentName: values.parentName, phone: values.phone,
          journey, className, subjectId,
          courseFormat: format, commune: values.commune || "", quartier: values.quartier || "",
          addressHint: values.addressHint || "", objective: values.objective || "",
          cadence, schedule, sessions, quotedTotal: price.total,
          accepted: !admin && values.accepted === "on", website: values.website || "",
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Envoi non confirmé. Réessayez avec ce formulaire.");
      if (admin) router.push(`/admin/accompagnement/${payload.id}`);
      else { setReference(payload.reference); setContractPath(payload.path || ""); }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Envoi impossible.");
    } finally { setBusy(false); }
  }
  if (reference) return (
    <section className={styles.success} aria-live="polite">
      <span className={styles.successIcon}><Check size={28} aria-hidden="true" /></span>
      <h2>Demande reçue</h2>
      <p>Notre équipe vous contacte pour organiser vos cours.</p>
      <p>Votre référence : <strong>{reference}</strong></p>
      <div className={styles.successLinks}>
        {contractPath && <a className={styles.primaryButton} href={contractPath}>Mon récapitulatif privé<ArrowRight size={16} aria-hidden="true" /></a>}
        <a className={styles.textLink} href="/contact">Contacter Compétence</a>
      </div>
    </section>
  );
  return (
    <form ref={formRef} onSubmit={submit} onChange={() => { if (error) setError(""); }} noValidate className={styles.form} aria-label="Demande de cours" aria-busy={busy}>
      <ol className={styles.stepper} aria-label="Progression de votre demande">
        {steps.map((label, index) => <li key={label} aria-current={step === index ? "step" : undefined}><span>{step > index ? <Check size={13} aria-hidden="true" /> : index + 1}</span><span>{label}</span></li>)}
      </ol>
      <fieldset className={styles.stepBody} disabled={busy} aria-label="Détails de la demande">
        <section data-form-step="0" hidden={step !== 0} aria-labelledby="managed-course-heading">
          <div className={styles.stepHeading}><h2 id="managed-course-heading" tabIndex={-1}>Votre cours</h2><p>Choisissez un parcours, puis une matière ou une compétence.</p></div>
          <div className={styles.fields}>
            <div className={styles.full}>
              <p className={styles.choiceLabel} id="managed-journey-label">Parcours</p>
              <div className={`${styles.choices} ${styles.journeyChoices}`} role="group" aria-labelledby="managed-journey-label">
                {TEACHER_JOURNEYS.map((value) => (
                  <button type="button" key={value} className={styles.choice} aria-pressed={journey === value} onClick={() => {
                    if (journey !== value) {
                      setJourney(value);
                      setSubjectId("");
                      setOpenChoice(null);
                      setError("");
                    }
                  }}>
                    {value === "professionnel" ? <BriefcaseBusiness size={17} aria-hidden="true" /> : <ManagedCountryFlag journey={value} />}
                    {value === "professionnel" ? MANAGED_PROFESSIONAL_CLASS : TEACHER_JOURNEY_CONFIG[value].shortLabel}
                  </button>
                ))}
              </div>
            </div>
            <div className={`${styles.full} ${professional ? "" : styles.courseFields}`}>
              {!professional && <CourseChoice
                id="managed-class-choice"
                label="Classe"
                placeholder="Choisir une classe"
                groups={classOptions}
                value={schoolClass}
                open={openChoice === "class"}
                onOpenChange={(open) => setOpenChoice(open ? "class" : null)}
                onSelect={(value) => {
                  if (schoolClass !== value) {
                    setSchoolClass(value);
                    setSubjectId("");
                  }
                  setError("");
                }}
              />}
              <CourseChoice
                id={subjectControlId}
                label={subjectLabel}
                placeholder={subjectPrompt}
                searchLabel={professional ? "Rechercher une compétence" : "Rechercher une matière"}
                groups={subjectOptions}
                value={subjectId}
                open={openChoice === "subject"}
                invalid={step === 0 && Boolean(error) && !selectedSubject}
                onOpenChange={(open) => setOpenChoice(open ? "subject" : null)}
                onSelect={(value) => { setSubjectId(value); setError(""); }}
              />
            </div>
            <div className={styles.full}>
              <p className={styles.choiceLabel} id="managed-format-label">Où se déroule le cours ?</p>
              <div className={styles.choices} role="group" aria-labelledby="managed-format-label">
                <button className={styles.choice} type="button" aria-pressed={format === "HOME"} onClick={() => setFormat("HOME")}><Home size={17} aria-hidden="true" />À domicile</button>
                <button className={styles.choice} type="button" aria-pressed={format === "ONLINE"} onClick={() => setFormat("ONLINE")}><Monitor size={17} aria-hidden="true" />En ligne</button>
              </div>
            </div>
          </div>
        </section>
        <section data-form-step="1" hidden={step !== 1} aria-labelledby="managed-sessions-heading">
          <div className={styles.stepHeading}><h2 id="managed-sessions-heading" tabIndex={-1}>Vos disponibilités</h2><p>Chaque séance dure 2 heures.</p></div>
          <div className={styles.fields}>
            <div className={`${styles.choices} ${styles.full}`} role="group" aria-label="Organisation des séances">
              <button type="button" className={styles.choice} aria-pressed={scheduleMode === "WEEKLY"} onClick={() => chooseScheduleMode("WEEKLY")}>Chaque semaine</button>
              <button type="button" className={styles.choice} aria-pressed={scheduleMode === "DATES"} onClick={() => chooseScheduleMode("DATES")}>Dates ponctuelles</button>
            </div>
            {scheduleMode === "WEEKLY" ? <>
              <label className={styles.field}>Séances par semaine<select className={styles.input} value={frequency} onChange={(event) => changeFrequency(Number(event.target.value))}>{Array.from({ length: MANAGED_MAX_WEEKLY_SLOTS }, (_, index) => index + 1).map((value) => <option key={value} value={value}>{value} par semaine</option>)}</select></label>
              <label className={styles.field}>Pendant<select className={styles.input} value={weeks} onChange={(event) => setWeeks(Number(event.target.value))} aria-label="Nombre de semaines">{Array.from({ length: MANAGED_MAX_WEEKS }, (_, index) => index + 1).map((value) => <option key={value} value={value}>{value} semaine{value > 1 ? "s" : ""}</option>)}</select></label>
              <label className={`${styles.field} ${styles.full}`}>À partir du<input className={styles.input} type="date" value={startDate} onChange={(event) => { setStartDate(event.target.value); if (!templateEdited) setWeeklySlots(defaultManagedWeeklySlots(frequency, event.target.value)); }} required /></label>
              <div className={`${styles.full} ${styles.weeklyTemplate}`}>
                <p className={styles.choiceLabel}>Jours et heures à répéter</p>
                {weeklySlots.map((slot, index) => <div key={index} className={styles.dateRow}><span>{index + 1}</span><select className={styles.input} aria-label={`Jour créneau ${index + 1}`} value={slot.dayOfWeek} onChange={(event) => { setTemplateEdited(true); setWeeklySlots(weeklySlots.map((item, at) => at === index ? { ...item, dayOfWeek: Number(event.target.value) } : item)); }}>{MANAGED_WEEK_DAYS.map((day) => <option key={day.value} value={day.value}>{day.label}</option>)}</select><input className={styles.input} aria-label={`Heure créneau ${index + 1}`} type="time" min="08:00" max="20:00" step={1800} required value={slot.time} onChange={(event) => { setTemplateEdited(true); setWeeklySlots(weeklySlots.map((item, at) => at === index ? { ...item, time: event.target.value } : item)); }} /></div>)}
              </div>
              <output className={`${styles.full} ${styles.scheduleMath}`} aria-live="polite">{frequency} séance{frequency > 1 ? "s" : ""} × {weeks} semaine{weeks > 1 ? "s" : ""}<strong>{number} séances</strong><small>4 semaines = 28 jours. Le règlement mensuel reste distinct.</small></output>
              {sessions.length > 0 && <details className={`${styles.disclosure} ${styles.full}`}>
                <summary>Voir les {sessions.length} dates calculées<ChevronDown size={15} aria-hidden="true" /></summary>
                <div className={styles.calculatedDates}>{sessions.map((session, index) => <div key={`${session.date}:${session.time}`}><span>{index + 1}</span><span>{new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${session.date}T00:00:00Z`))}</span><strong>{session.time} · 2 h</strong></div>)}</div>
                <button type="button" className={styles.secondaryButton} onClick={() => chooseScheduleMode("DATES", true)}>Personnaliser ces dates</button>
              </details>}
            </> : <>
              <label className={`${styles.field} ${styles.full}`}>Nombre de séances<input className={styles.input} type="number" min={1} max={MANAGED_MAX_SESSIONS} value={count} onChange={(event) => setCount(event.target.value)} required /></label>
              <div className={`${styles.dateRows} ${styles.full}`}>{sessions.map((session, index) => <div key={index} className={styles.dateRow}><span>{index + 1}</span><input aria-label={`Date séance ${index + 1}`} className={styles.input} type="date" value={session.date} required onChange={(event) => setDates({ ...dates, [index]: { ...dates[index], date: event.target.value } })} /><input aria-label={`Heure séance ${index + 1}`} className={styles.input} type="time" min="08:00" max="20:00" step={1800} required value={session.time} onChange={(event) => setDates({ ...dates, [index]: { ...dates[index], time: event.target.value } })} /></div>)}</div>
            </>}
            {scheduleError && <p className={`${styles.full} ${styles.scheduleError}`} role="alert">{scheduleError}</p>}
            <label className={`${styles.field} ${styles.full}`}>Fréquence de paiement<select className={styles.input} value={cadence} onChange={(event) => setCadence(event.target.value)}><option value="WEEKLY">Chaque semaine</option><option value="FORTNIGHTLY">Toutes les deux semaines</option><option value="MONTHLY">Chaque mois</option></select></label>
          </div>
        </section>
        <section data-form-step="2" hidden={step !== 2} aria-labelledby="managed-contact-heading">
          <div className={styles.stepHeading}><h2 id="managed-contact-heading" tabIndex={-1}>Vos coordonnées</h2><p>Indiquez le nom et le numéro à utiliser pour organiser vos cours.</p></div>
          <div className={styles.recap}><BookOpen size={21} aria-hidden="true" /><div>{professional ? MANAGED_PROFESSIONAL_CLASS : `${TEACHER_JOURNEY_CONFIG[journey].shortLabel} · ${className}`} · {selectedSubject?.label}<small>{sessions.length} {sessions.length === 1 ? "séance" : "séances"} de 2 h · {format === "HOME" ? "À domicile" : "En ligne"}</small></div></div>
          <div className={styles.fields}>
            <label className={styles.field}>{professional ? "Votre nom" : "Nom du parent"}<input className={styles.input} name="parentName" autoComplete="name" minLength={2} maxLength={100} required /></label>
            <label className={styles.field}>Téléphone<input className={styles.input} name="phone" autoComplete="tel" type="tel" placeholder="07 00 00 00 00" required /></label>
            {format === "HOME" && <>
              <label className={styles.field}>Commune<input className={styles.input} name="commune" maxLength={100} autoComplete="address-level2" required /></label>
              <label className={styles.field}>Quartier<input className={styles.input} name="quartier" maxLength={100} required /></label>
              <details className={`${styles.optional} ${styles.full}`}><summary>Préciser l'adresse (facultatif)<ChevronDown size={15} aria-hidden="true" /></summary><input aria-label="Indication du lieu" className={styles.input} name="addressHint" maxLength={240} /></details>
            </>}
          </div>
          <details className={styles.optional} style={{ marginTop: 20 }}><summary>Préciser un objectif (facultatif)<ChevronDown size={15} aria-hidden="true" /></summary><textarea aria-label="Objectif" name="objective" maxLength={500} className={styles.input} placeholder={professional ? "Ex. automatiser un tableau de suivi" : "Ex. reprendre confiance en mathématiques"} /></details>
          <details className={styles.disclosure} style={{ marginTop: 22 }}>
            <summary>Échéancier et engagements<ChevronDown size={15} aria-hidden="true" /></summary>
            <p>Vous réglez Compétence hors ligne. Aucun supplément sans votre accord.</p>
            {installments.map((item) => <div className={styles.installment} key={item.dueDate}><span>{new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${item.dueDate}T00:00:00Z`))}</span><strong>{money(item.amount)}</strong></div>)}
            <ol className={styles.termsList}>{MANAGED_PARENT_TERMS.map((term) => <li key={term}>{term}</li>)}</ol>
          </details>
          {!admin ? <label className={styles.consent}><input name="accepted" type="checkbox" required /><span>J'accepte les dates, le montant, l'échéancier et les <a href="/engagements-accompagnement" target="_blank" rel="noopener noreferrer">conditions d'accompagnement</a>. J'ai lu la <a href="/politique-confidentialite" target="_blank" rel="noopener noreferrer">confidentialité</a>.</span></label> : <p className={styles.consent}>L'accord du client sera recueilli par lien privé avant attribution.</p>}
        </section>
      </fieldset>
      <div className={styles.summary} aria-live="polite" aria-atomic="true"><div><p>{validCount ? number : "—"} {validCount && number === 1 ? "séance de 2 h" : "séances de 2 h"}</p><small>{money(price.perSession)} / séance</small></div><strong>{validCount ? money(price.total) : "—"}</strong></div>
      <input name="website" aria-hidden="true" tabIndex={-1} autoComplete="off" hidden />
      {error && <p id="managed-form-error" role="alert" className={styles.error}>{error}</p>}
      <div className={styles.formActions}>
        {step > 0 && <button type="button" className={styles.secondaryButton} onClick={() => showStep(step - 1)} disabled={busy}><ArrowLeft size={16} aria-hidden="true" /><span>Retour</span></button>}
        {step < 2
          ? <button key="continue" type="button" className={styles.primaryButton} onClick={nextStep}>Continuer<ArrowRight size={17} aria-hidden="true" /></button>
          : <button key="send" type="submit" className={styles.primaryButton} disabled={busy || !validCount}>{busy ? "Enregistrement…" : admin ? "Créer le dossier" : "Envoyer ma demande"}<ArrowRight size={17} aria-hidden="true" /></button>}
      </div>
    </form>
  );
}
