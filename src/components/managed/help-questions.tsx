"use client";

import { useState } from "react";
import { ArrowRight, BookOpen, CalendarDays, ChevronDown, GraduationCap, KeyRound, Search, WalletCards, X } from "lucide-react";
import styles from "./information.module.css";

const topics = [
  { id: "demande", label: "Demander un cours", icon: BookOpen },
  { id: "suivi", label: "Suivre mes séances", icon: CalendarDays },
  { id: "tarifs", label: "Tarifs et règlements", icon: WalletCards },
  { id: "connexion", label: "Accès au compte", icon: KeyRound },
  { id: "professeurs", label: "Professeurs", icon: GraduationCap },
];

function questions(price: string) {
  return [
    { topic: "demande", title: "Puis-je demander un cours sans compte ?",
      text: "Oui. Sélectionnez votre parcours, votre matière et vos créneaux, puis indiquez vos coordonnées. Conservez la référence et le lien privé affichés après l’envoi.",
      link: "Demander un cours", href: "/demande-cours" },
    { topic: "demande", title: "Comment choisir une matière ou une compétence ?",
      text: "Pour le système ivoirien ou français, sélectionnez d’abord la classe. Ouvrez ensuite la liste des matières. Pour une formation professionnelle, choisissez « Professionnel » et recherchez la compétence, par exemple Excel. Effacez la recherche pour revoir toute la liste.",
      link: "Choisir mon parcours", href: "/demande-cours" },
    { topic: "demande", title: "Comment trouver un professeur adapté ?",
      text: "Décrivez votre besoin et indiquez où le cours doit avoir lieu. Compétence recherche un professeur compatible avec votre niveau et vos disponibilités, puis vous contacte pour organiser les séances.",
      link: "Voir les étapes", href: "/comment-ca-marche" },
    { topic: "suivi", title: "Où retrouver ma demande et mon récapitulatif ?",
      text: "Après l’envoi, ouvrez « Mon récapitulatif privé », puis « Consulter ma proposition ». Ce lien est valable sept jours. Si vous l’avez perdu ou s’il a expiré, contactez-nous avec votre référence. Les dossiers déjà rattachés sont dans « Mes cours ».",
      link: "Ouvrir mes cours", href: "/client/accompagnement" },
    { topic: "suivi", title: "Comment reporter ou annuler une séance ?",
      text: "Pour un report, prévenez l’équipe en précisant la référence, la date concernée et vos nouvelles disponibilités. Pour une annulation ou une réclamation, utilisez votre lien privé ou contactez-nous. Une demande de changement doit être examinée avant de prendre effet.",
      link: "Contacter l’équipe", href: "/contact?sujet=seance" },
    { topic: "suivi", title: "Que faire si mon cours n’a pas eu lieu ?",
      text: "Ne confirmez pas la séance. Signalez le problème depuis le lien privé ou au service client avec la référence et la date du cours. Pour une ancienne réservation, ouvrez le service client de votre espace.",
      link: "Signaler une difficulté", href: "/contact?sujet=seance" },
    { topic: "tarifs", title: "Combien coûte une formation professionnelle ?",
      text: "Une séance professionnelle de deux heures coûte " + price + ". Le total dépend du nombre de séances choisies, sans renouvellement automatique.",
      link: "Demander une formation", href: "/demande-cours?systeme=professionnel" },
    { topic: "tarifs", title: "À qui dois-je régler mes cours ?",
      text: "Le règlement se fait auprès de Compétence selon l’échéancier accepté. Le formulaire indique le total avant envoi et ne demande aucun paiement en ligne. Pour un cours scolaire, le prix dépend de la classe et du système choisi.",
      link: "Consulter les tarifs", href: "/tarifs" },
    { topic: "connexion", title: "J’ai oublié mon mot de passe client. Que faire ?",
      text: "Ouvrez la page de récupération et suivez les indications avec les coordonnées liées à votre compte. Si vous ne recevez rien, vérifiez vos courriers indésirables. Ne transmettez jamais votre mot de passe à un tiers.",
      link: "Récupérer mon compte client", href: "/mot-de-passe-oublie" },
    { topic: "connexion", title: "Mon accès professeur a expiré. Comment le renouveler ?",
      text: "Sur la page de connexion professeur, choisissez « Mot de passe oublié ou accès expiré ? ». Utilisez le numéro associé à votre profil et suivez les instructions. Si vous recevez plusieurs e-mails, ouvrez le plus récent. Le lien de récupération est personnel et à usage unique.",
      link: "Récupérer mon accès professeur", href: "/professeur/connexion?recuperation=1" },
    { topic: "connexion", title: "Comment consulter ou corriger mes données personnelles ?",
      text: "Adressez votre demande à Compétence en précisant ce que vous souhaitez consulter ou modifier. N’incluez ni mot de passe ni lien privé dans le message.",
      link: "Consulter mes droits", href: "/politique-confidentialite#droits" },
    { topic: "professeurs", title: "Où retrouver mes missions et ma rémunération ?",
      text: "Connectez-vous à l’espace professeur. Vérifiez le planning et le montant proposé avant d’accepter la mission. Le règlement dépend de la réalisation et de la validation des séances ainsi que de l’encaissement correspondant.",
      link: "Ouvrir l’espace professeur", href: "/professeur" },
    { topic: "professeurs", title: "Je ne suis plus disponible pour une séance. Qui prévenir ?",
      text: "Prévenez Compétence dès que possible. Indiquez la mission concernée, la date et les créneaux de remplacement que vous pouvez proposer. N’envoyez pas les coordonnées de l’apprenant.",
      link: "Prévenir Compétence", href: "/contact?sujet=seance" },
  ];
}

function normalize(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/(\d)\s+(?=\d)/g, "$1").replace(/[^a-z0-9]+/g, " ").trim();
}

export function HelpQuestions({ price }: { price: string }) {
  const [search, setSearch] = useState("");
  const terms = normalize(search).split(/ +/).filter(Boolean);
  const results = questions(price).filter((q) => {
    const keywords = topics.find((item) => item.id === q.topic)?.label;
    const content = normalize([keywords, q.title, q.text, q.link].join(" "));
    return terms.every((term) => content.includes(term));
  });
  return (
    <div className={styles.help}>
      <div className={styles.search} role="search" aria-label="Recherche dans l’aide">
        <Search size={21} aria-hidden="true" />
        <input aria-label="Rechercher dans l’aide" type="search" autoComplete="off" value={search}
          placeholder="Matière, tarif, mot de passe…" onChange={(e) => setSearch(e.target.value)} />
        {search && <button type="button" aria-label="Effacer la recherche" onClick={(event) => {
          event.currentTarget.parentElement?.querySelector("input")?.focus();
          setSearch("");
        }}><X size={18} aria-hidden="true" /></button>}
      </div>
      <p role="status" className={terms.length ? styles.count : "sr-only"}>
        {terms.length ? results.length ? results.length + (results.length === 1 ? " réponse" : " réponses") : "Aucune réponse trouvée. Essayez un autre mot ou contactez notre équipe." : ""}
      </p>
      <div className={styles.columns}>
        <nav className={styles.topics} aria-label="Thèmes de l’aide">
          {topics.map(({ id, label, icon: Icon }) => (
            <a key={id} href={"#" + id} onClick={() => setSearch("")}><Icon size={18} aria-hidden="true" />{label}</a>
          ))}
        </nav>
        <div className={styles.answers}>
          {topics.map(({ id, label }) => {
            const list = results.filter((item) => item.topic === id);
            return <section id={id} key={id} hidden={!list.length} tabIndex={-1}>
              <h2>{label}</h2>
              {list.map(({ title, text, link, href }) => (
                <details key={title} name={"question-" + id}>
                  <summary>{title}<ChevronDown size={19} aria-hidden="true" /></summary>
                  <p>{text}</p>
                  <a href={href}>{link}<ArrowRight size={16} aria-hidden="true" /></a>
                </details>
              ))}
            </section>;
          })}
          {!results.length && <button className={styles.reset} onClick={() => setSearch("")}>Voir toutes les questions</button>}
        </div>
      </div>
    </div>
  );
}
