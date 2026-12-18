"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRight, CheckCircle2, Mail, MapPin, Phone, Send } from "lucide-react";
import { ManagedPublicShell } from "@/components/managed/public-shell";
import { InformationHeader } from "@/components/managed/information";
import styles from "@/components/managed/managed-public.module.css";

const supportSubjects = {
  seance: "Modifier ou suivre une séance",
  compte: "Accéder à mon compte",
  donnees: "Mes données personnelles",
};

const subjects = [
  "Demander un cours ou une formation",
  supportSubjects.seance,
  supportSubjects.compte,
  "Règlement ou facture",
  "Proposer un professeur",
  "Partenariat avec une école ou une entreprise",
  supportSubjects.donnees,
  "Autre question",
];

function SubjectSelect({ value = "" }: { value?: string }) {
  return (
    <select name="subject" className={styles.input} defaultValue={value} required>
      <option value="" disabled>Choisir un sujet</option>
      {subjects.map((subject) => <option key={subject}>{subject}</option>)}
    </select>
  );
}

function SuggestedSubject() {
  const key = useSearchParams().get("sujet");
  const value = key === "donnees" || key === "seance" || key === "compte" ? supportSubjects[key] : "";
  return <SubjectSelect key={value} value={value} />;
}

export default function ContactPage() {
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setSending(true);
    setError("");
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(fields),
      });
      const data = await response.json();
      if (!response.ok || !data.ok) {
        setError(data.error || "Votre message n’a pas pu être envoyé. Veuillez réessayer.");
        return;
      }
      setSent(true);
    } catch {
      setError("Connexion interrompue. Vérifiez votre réseau puis réessayez, ou appelez le service client.");
    } finally {
      setSending(false);
    }
  }

  return (
    <ManagedPublicShell>
      <InformationHeader kind="contact" title="Contacter notre équipe" intro="Pour une séance prévue aujourd’hui, appelez-nous. Pour toute autre question, écrivez-nous." />
      <div className={styles.contactLayout}>
        {sent ? (
          <section role="status" className={styles.contactDetails}>
            <CheckCircle2 size={28} aria-hidden="true" />
            <h2>Message reçu</h2>
            <p>Notre équipe vous répondra à l’adresse email indiquée.</p>
            <button className={styles.secondaryButton} onClick={() => setSent(false)}>Écrire un autre message</button>
            <a className={styles.textLink} href="/">Retour à l’accueil</a>
          </section>
        ) : (
          <form onSubmit={submit} className={styles.form}>
            <div className={styles.stepBody}>
              <div className={styles.stepHeading}><h2>Votre message</h2><p>Si vous avez une référence de demande, indiquez-la dans le message.</p></div>
              <div className={styles.fields}>
                <label className={styles.field}>Nom complet
                  <input className={styles.input} name="name" autoComplete="name" minLength={2} maxLength={100} required />
                </label>
                <label className={styles.field}>Téléphone (facultatif)
                  <input className={styles.input} name="phone" type="tel" autoComplete="tel" maxLength={40} />
                </label>
                <label className={`${styles.field} ${styles.full}`}>Adresse e-mail
                  <input className={styles.input} name="email" type="email" autoComplete="email" maxLength={254} required />
                </label>
                <label className={`${styles.field} ${styles.full}`}>Sujet
                  <Suspense fallback={<SubjectSelect />}><SuggestedSubject /></Suspense>
                </label>
                <label className={`${styles.field} ${styles.full}`}>Message
                  <textarea className={styles.input} name="message" rows={5} minLength={10} maxLength={5000} placeholder="Décrivez votre besoin en 10 caractères minimum." required />
                </label>
              </div>
            </div>
            <p className={styles.contactNotice}>Gardez vos mots de passe et liens privés confidentiels. <a href="/politique-confidentialite#donnees">Utilisation de vos données</a></p>
            {error && <p role="alert" className={styles.error}>{error}</p>}
            <div className={styles.formActions}>
              <button type="submit" className={styles.primaryButton} disabled={sending}>{sending ? "Envoi en cours…" : "Envoyer mon message"} <Send size={17} aria-hidden="true" /></button>
            </div>
          </form>
        )}
        <aside className={styles.contactDetails}>
          <h2>Service client</h2>
          <a href="tel:+2250161393939"><Phone size={18} aria-hidden="true" />+225 01 61 39 39 39</a>
          <p>Du lundi au samedi, de 8 h à 18 h</p>
          <a href="mailto:contact@competence.ci"><Mail size={18} aria-hidden="true" />contact@competence.ci</a>
          <p><MapPin size={18} aria-hidden="true" />Cocody, Abidjan, Côte d’Ivoire</p>
          <hr />
          <a href="/aide">Consulter le centre d’aide <ArrowRight size={16} aria-hidden="true" /></a>
          <hr />
          <h2>Vous cherchez un professeur ?</h2>
          <p>Précisez la matière, le niveau ou la compétence à travailler et vos disponibilités.</p>
          <a href="/demande-cours" className={styles.secondaryButton}>Demander un cours <ArrowRight size={16} aria-hidden="true" /></a>
        </aside>
      </div>
    </ManagedPublicShell>
  );
}
