"use client";

import { formatQuantity } from "@/lib/format";
import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useForm, Controller, useWatch, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { CalendarClock, Camera, CheckCircle2, Clock, ExternalLink, FileText, KeyRound, Loader2, Save, ScanText, Search, ShieldCheck, Trash2, UploadCloud, X } from "lucide-react";
import { ProfessorImage } from "@/components/shared/professor-image";
import { PasswordInput } from "@/components/shared/password-input";
import { PasswordRuleList } from "@/components/shared/password-rule-list";
import { SearchableCatalogSelect } from "@/components/shared/searchable-catalog-select";
import { createEmptyAvailability, normalizeAvailability, TWO_HOUR_SLOTS, WEEK_DAYS } from "@/lib/scheduling";
import { validateTeacherPhotoUrl } from "@/lib/teacher-photo";
import { MANAGED_PRICE_GROUPS } from "@/lib/managed-pricing";
import { PLATFORM_COMMISSION_PERCENT, PRICE_TIERS } from "@/lib/pricing";
import { formatFCFA } from "@/lib/format";
import { paymentServiceFeeDescription } from "@/lib/payment-service-fees";
import { normalizeTeacherFormInitial } from "@/lib/teacher-form-data";
import { isPasswordCompliant, PASSWORD_MIN_LENGTH } from "@/lib/password-policy";
import { requiresTeacherHomeCommune } from "@/lib/teacher-home-delivery";
import { TEMPORARY_PASSWORD_TTL_HOURS } from "@/lib/temporary-password-policy";
import { filterLevelsForJourney, filterSubjectsForJourney } from "@/lib/catalog-journey";
import { TEACHER_JOURNEY_CONFIG, TEACHER_JOURNEYS, type TeacherJourneyEligibility } from "@/lib/teacher-journeys";
import { prepareTeacherImageUpload } from "@/lib/client/teacher-image-upload";
import { SCHOOL_JOURNEYS, teacherPreciseLevelOptions } from "@/lib/teacher-precise-levels";
import { cn } from "@/lib/utils";
import {
  CLIENT_IDENTITY_VERIFICATION_METHOD_OPTIONS,
  IDENTITY_VERIFICATION_REFERENCE_MAX_LENGTH,
  IDENTITY_VERIFICATION_REFERENCE_MIN_LENGTH,
  isSafeIdentityVerificationReference,
  normalizeIdentityVerificationReference,
} from "@/lib/client-identity-verification";

const PUBLIC_VISIBLE_TEACHER_STATUSES = ["ACTIVE"] as const;
type OfficialPriceGroup = {
  title: string;
  rows: ReadonlyArray<readonly [string, number]>;
};

const OFFICIAL_PRICE_GROUPS: readonly OfficialPriceGroup[] = [
  {
    title: "Système ivoirien",
    rows: [
      ["CP1 à CM1", PRICE_TIERS.IVOIRIEN_CP1_CM1_15000.amount],
      ["CM2 à 4e", PRICE_TIERS.IVOIRIEN_CM2_4E_20000.amount],
      ["3e à 1ère", PRICE_TIERS.IVOIRIEN_3E_1ERE_25000.amount],
      ["Terminale", PRICE_TIERS.IVOIRIEN_TERMINALE_30000.amount],
    ],
  },
  {
    title: "Système français",
    rows: [
      ["CP1 à CM1", PRICE_TIERS.FRANCAIS_CP_CM1_37500.amount],
      ["CM2 à 4e", PRICE_TIERS.FRANCAIS_CM2_4E_50000.amount],
      ["3e à 1ère", PRICE_TIERS.FRANCAIS_3E_1ERE_62500.amount],
      ["Terminale", PRICE_TIERS.FRANCAIS_TERMINALE_75000.amount],
    ],
  },
  {
    title: "Professionnel",
    rows: [["Toute compétence", PRICE_TIERS.PROFESSIONNEL_40000.amount]],
  },
];

function normalizeSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function matchesSearch(label: string, query: string) {
  const normalizedLabel = normalizeSearch(label);
  const normalizedQuery = normalizeSearch(query);
  if (!normalizedQuery) return true;
  return normalizedQuery.split(/\s+/).every((part) => normalizedLabel.includes(part));
}

function isPublicVisibleTeacherStatus(status?: string) {
  return PUBLIC_VISIBLE_TEACHER_STATUSES.includes(status as (typeof PUBLIC_VISIBLE_TEACHER_STATUSES)[number]);
}

const schema = z.object({
  fullName: z.string().min(2, "Nom requis"),
  professionalName: z.string().optional(),
  photoUrl: z.string().trim().optional().default(""),
  phone: z.string().min(5, "Téléphone requis"),
  portalAccessEnabled: z.boolean().default(false),
  portalPhone: z.string().optional(),
  portalPassword: z.string().optional(),
  email: z.string().optional(),
  commune: z.string().optional(),
  quartier: z.string().optional(),
  addressHint: z.string().optional(),
  jobTitle: z.string().min(2, "Titre requis"),
  bio: z.string().min(10, "Bio trop courte"),
  experienceYears: z.coerce.number().min(0).default(0),
  diploma: z.string().optional(),
  cvUrl: z.string().optional(),
  careerSummary: z.string().optional(),
  skills: z.string().optional(),
  workHistory: z.string().optional(),
  certifications: z.string().optional(),
  teachingAchievements: z.string().optional(),
  learnersCoached: z.coerce.number().min(0).default(0),
  profileType: z.string().default("ENSEIGNANT"),
  status: z.string().default("ACTIVE"),
  featured: z.boolean().default(false),
  badgeVerified: z.boolean().default(true),
  badgeRecommended: z.boolean().default(false),
  badgeNew: z.boolean().default(true),
  badgePopular: z.boolean().default(false),
  badgePremium: z.boolean().default(false),
  internalNote: z.string().optional(),
  adminRating: z.coerce.number().min(0).max(5).default(0),
  adminRatingNote: z.string().max(500, "Commentaire limité à 500 caractères").optional(),
  adminRatingPublic: z.boolean().default(true),
  offersHome: z.boolean().default(true),
  offersOnline: z.boolean().default(true),
  offersGroup: z.boolean().default(false),
  offersIvorianSystem: z.boolean().default(true),
  offersFrenchSystem: z.boolean().default(false),
  offersProfessionalTraining: z.boolean().default(false),
  pricePerHour: z.coerce.number().min(0).default(10000),
  pricePerSession: z.coerce.number().min(0).default(10000),
  pricePack4: z.coerce.number().min(0).default(38000),
  pricePack8: z.coerce.number().min(0).default(72000),
  commissionRate: z.coerce.number().min(0).max(60).default(PLATFORM_COMMISSION_PERCENT),
  pricingTier: z.string().default("STANDARD"),
}).superRefine((values, ctx) => {
  if (!values.offersIvorianSystem && !values.offersFrenchSystem && !values.offersProfessionalTraining) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["offersIvorianSystem"],
      message: "Activez au moins une mini-application pour ce professeur.",
    });
  }
  const photoUrl = values.photoUrl?.trim() ?? "";
  if (requiresTeacherHomeCommune(values)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["commune"],
      message: "Une commune principale est obligatoire pour calculer les déplacements d'un professeur actif à domicile.",
    });
  }
  if (isPublicVisibleTeacherStatus(values.status) && !photoUrl) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["photoUrl"],
      message: "La photo réelle du professeur est obligatoire pour un profil actif visible.",
    });
    return;
  }
  if (photoUrl && !validateTeacherPhotoUrl(photoUrl).ok) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["photoUrl"],
      message: "Utilisez une photo JPG, JPEG, PNG ou WEBP avec une URL http(s) ou un chemin local.",
    });
  }
  if (values.portalAccessEnabled) {
    const loginPhone = values.portalPhone?.trim() || values.phone?.trim();
    if (!loginPhone) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["portalPhone"],
        message: "Téléphone de connexion requis pour activer l'espace professeur.",
      });
    }
    if (values.portalPassword && !isPasswordCompliant(values.portalPassword)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["portalPassword"],
        message: `Le mot de passe professeur doit contenir au moins ${PASSWORD_MIN_LENGTH} caractères, une lettre et un chiffre.`,
      });
    }
  }
});

type FormValues = z.infer<typeof schema>;

type TeacherFormTab = "infos" | "acces" | "pro" | "matieres" | "dispo" | "zones" | "tarifs" | "eval";

const FIELD_TAB: Partial<Record<keyof FormValues, TeacherFormTab>> = {
  fullName: "infos",
  professionalName: "infos",
  photoUrl: "infos",
  phone: "infos",
  email: "infos",
  commune: "infos",
  quartier: "infos",
  addressHint: "infos",
  status: "infos",
  featured: "infos",
  portalAccessEnabled: "acces",
  portalPhone: "acces",
  portalPassword: "acces",
  jobTitle: "pro",
  bio: "pro",
  experienceYears: "pro",
  diploma: "pro",
  cvUrl: "pro",
  careerSummary: "pro",
  skills: "pro",
  workHistory: "pro",
  certifications: "pro",
  teachingAchievements: "pro",
  learnersCoached: "pro",
  profileType: "pro",
  pricePerHour: "tarifs",
  pricePerSession: "tarifs",
  pricePack4: "tarifs",
  pricePack8: "tarifs",
  commissionRate: "tarifs",
  pricingTier: "tarifs",
  offersHome: "tarifs",
  offersOnline: "tarifs",
  offersGroup: "tarifs",
  offersIvorianSystem: "matieres",
  offersFrenchSystem: "matieres",
  offersProfessionalTraining: "matieres",
  adminRating: "eval",
  adminRatingNote: "eval",
  adminRatingPublic: "eval",
  badgeVerified: "eval",
  badgeRecommended: "eval",
  badgeNew: "eval",
  badgePopular: "eval",
  badgePremium: "eval",
  internalNote: "eval",
};

type Subject = { id: string; name: string };
type Level = { id: string; name: string; order?: number };
type Commune = { id: string; name: string; quarters?: Array<{ id: string; name: string }> };
type CvAnalysisFields = Partial<Pick<
  FormValues,
  "fullName" | "email" | "phone" | "commune" | "quartier" | "jobTitle" | "bio" | "experienceYears" | "diploma" | "cvUrl" | "careerSummary" | "skills" | "workHistory" | "certifications" | "teachingAchievements" | "learnersCoached" | "profileType"
>>;
type CvAnalysisResult = {
  fields: CvAnalysisFields;
  detectedSections?: Array<{ label: string; items: string[] }>;
  generatedFields?: Array<keyof CvAnalysisFields>;
  suggestedSubjects?: string[];
  suggestedLevels?: string[];
  missingCriticalFields?: string[];
  previewText?: string;
  extractedCharacters?: number;
  confidence?: number;
  warnings?: string[];
  filename?: string;
  cvUrl?: string;
};

const MAX_CV_SIZE = 4 * 1024 * 1024;
const CV_ACCEPT = ".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown";
const CV_FIELD_LABELS: Partial<Record<keyof CvAnalysisFields, string>> = {
  fullName: "Nom complet",
  email: "Email",
  phone: "Téléphone",
  commune: "Commune",
  quartier: "Quartier",
  jobTitle: "Titre professionnel",
  bio: "Bio",
  experienceYears: "Années d'expérience",
  diploma: "Diplôme principal",
  careerSummary: "Mini CV",
  skills: "Compétences clés",
  workHistory: "Parcours",
  certifications: "Certifications / preuves",
  teachingAchievements: "Résultats",
  learnersCoached: "Apprenants encadrés",
  profileType: "Type de profil",
};

function countAvailabilitySlots(availability: Record<string, Record<string, boolean>>) {
  return WEEK_DAYS.reduce(
    (total, day) => total + TWO_HOUR_SLOTS.filter((slot) => availability[day.key]?.[slot.key]).length,
    0,
  );
}

export function TeacherForm({
  mode,
  teacherId,
  initial,
  subjects,
  levels,
  communes,
  managedPricing,
  defaultCommissionPercent = PLATFORM_COMMISSION_PERCENT,
}: {
  mode: "create" | "edit";
  teacherId?: string;
  initial?: any;
  subjects: Subject[];
  levels: Level[];
  communes: Commune[];
  managedPricing: boolean;
  defaultCommissionPercent?: number;
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoDragActive, setPhotoDragActive] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoSavedMessage, setPhotoSavedMessage] = useState("");
  const [analyzingCv, setAnalyzingCv] = useState(false);
  const [cvError, setCvError] = useState<string | null>(null);
  const [cvAnalysis, setCvAnalysis] = useState<CvAnalysisResult | null>(null);
  const [cvSavedMessage, setCvSavedMessage] = useState("");
  const [passwordIdentityVerified, setPasswordIdentityVerified] = useState(false);
  const [passwordVerificationMethod, setPasswordVerificationMethod] = useState("");
  const [passwordVerificationReference, setPasswordVerificationReference] = useState("");
  const [activeTab, setActiveTab] = useState<TeacherFormTab>("infos");

  // Selections
  const [selectedSubjects, setSelectedSubjects] = useState<Record<string, boolean>>({});
  const [primarySubject, setPrimarySubject] = useState<string | null>(null);
  const [selectedLevels, setSelectedLevels] = useState<Record<string, boolean>>({});
  const [selectedPreciseLevels, setSelectedPreciseLevels] = useState<Record<string, boolean>>({});
  const [selectedZones, setSelectedZones] = useState<Record<string, boolean>>({});
  const [subjectQuery, setSubjectQuery] = useState("");
  const [levelQuery, setLevelQuery] = useState("");
  const [zoneQuery, setZoneQuery] = useState("");
  const [availability, setAvailability] = useState<Record<string, Record<string, boolean>>>(() => createEmptyAvailability());

  const { register, handleSubmit, control, setValue, getValues, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema) as any,
    defaultValues: initial
      ? {
          ...normalizeTeacherFormInitial(initial),
          experienceYears: initial.experienceYears ?? 0,
          learnersCoached: initial.learnersCoached ?? 0,
          pricePerHour: initial.pricePerHour ?? 10000,
          pricePerSession: initial.pricePerSession ?? 10000,
          pricePack4: initial.pricePack4 ?? 38000,
          pricePack8: initial.pricePack8 ?? 72000,
          commissionRate: initial.commissionRate ?? defaultCommissionPercent,
          portalAccessEnabled: initial.portalAccessEnabled ?? false,
          portalPhone: initial.portalPhone || initial.phone || "",
          portalPassword: "",
          adminRating: initial.adminRating ?? 0,
          adminRatingNote: initial.adminRatingNote ?? "",
          adminRatingPublic: initial.adminRatingPublic ?? true,
          offersIvorianSystem: initial.offersIvorianSystem ?? true,
          offersFrenchSystem: initial.offersFrenchSystem ?? false,
          offersProfessionalTraining: initial.offersProfessionalTraining ?? false,
        }
      : {
          profileType: "ENSEIGNANT",
          status: "ACTIVE",
          pricingTier: "STANDARD",
          badgeVerified: true,
          badgeNew: true,
          offersHome: true,
          offersOnline: true,
          offersIvorianSystem: true,
          offersFrenchSystem: false,
          offersProfessionalTraining: false,
          commissionRate: defaultCommissionPercent,
          pricePerHour: 10000,
          pricePerSession: 10000,
          pricePack4: 38000,
          pricePack8: 72000,
          experienceYears: 0,
          learnersCoached: 0,
          portalAccessEnabled: false,
          portalPhone: "",
          portalPassword: "",
          adminRating: 0,
          adminRatingNote: "",
          adminRatingPublic: true,
        } as any,
  });

  // Initialize selections from initial (edit mode)
  useEffect(() => {
    if (!initial) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const sSub: Record<string, boolean> = {};
      let primary: string | null = null;
      for (const s of initial.subjects ?? []) {
        const sid = s.subjectId || s.id;
        sSub[sid] = true;
        if (s.isPrimary) primary = sid;
      }
      setSelectedSubjects(sSub);
      setPrimarySubject(primary);
      const sLvl: Record<string, boolean> = {};
      for (const l of initial.levels ?? []) sLvl[l.levelId || l.id] = true;
      setSelectedLevels(sLvl);
      const sPrecise: Record<string, boolean> = {};
      for (const item of initial.preciseLevels ?? []) {
        if (item.journey && item.className && item.subjectId) {
          sPrecise[`${item.journey}:${item.className}:${item.subjectId}`] = true;
        }
      }
      setSelectedPreciseLevels(sPrecise);
      const sZ: Record<string, boolean> = {};
      for (const z of initial.zones ?? []) sZ[z.communeId || z.id] = true;
      setSelectedZones(sZ);
      if (initial.availability && typeof initial.availability === "object") {
        setAvailability(normalizeAvailability(initial.availability));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [initial]);

  const [
    commissionRate,
    photoUrl,
    fullName,
    professionalName,
    badgeVerified,
    status,
    portalAccessEnabled,
    selectedCommuneName,
    portalPasswordValue,
    offersIvorianSystem,
    offersFrenchSystem,
    offersProfessionalTraining,
  ] = useWatch({
    control,
    name: [
      "commissionRate",
      "photoUrl",
      "fullName",
      "professionalName",
      "badgeVerified",
      "status",
      "portalAccessEnabled",
      "commune",
      "portalPassword",
      "offersIvorianSystem",
      "offersFrenchSystem",
      "offersProfessionalTraining",
    ],
  });
  const teacherPasswordResetRequested = mode === "edit"
    && typeof portalPasswordValue === "string"
    && Boolean(portalPasswordValue.trim());
  const portalPasswordText = typeof portalPasswordValue === "string" ? portalPasswordValue : "";
  const portalPasswordRules = teacherPortalPasswordRules(portalPasswordText);
  const showPortalPasswordRules = Boolean(portalAccessEnabled)
    && (mode === "create" || !initial?.hasPortalPassword || portalPasswordText.trim().length > 0);
  const previewName = professionalName || fullName || initial?.professionalName || initial?.fullName || "Professeur";
  const activeWithoutPhoto = isPublicVisibleTeacherStatus(status) && !photoUrl;
  const communeSelectionGroups = useMemo(() => [{
    label: "Villes et communes de Côte d'Ivoire",
    options: communes.map((commune) => ({
      value: commune.name,
      label: commune.name,
      keywords: commune.name,
    })),
  }], [communes]);
  const selectedCommune = useMemo(
    () => communes.find((commune) => normalizeSearch(commune.name) === normalizeSearch(selectedCommuneName ?? "")),
    [communes, selectedCommuneName],
  );
  const quarterSelectionGroups = useMemo(() => [{
    label: selectedCommune ? `Quartiers - ${selectedCommune.name}` : "Quartiers référencés",
    options: (selectedCommune?.quarters ?? []).map((quarter) => ({
      value: quarter.name,
      label: quarter.name,
      keywords: `${quarter.name} ${selectedCommune?.name ?? ""}`,
    })),
  }], [selectedCommune]);
  const visibleCommunes = useMemo(() => {
    const normalizedQuery = normalizeSearch(zoneQuery);
    if (!normalizedQuery) return communes;
    return communes.filter((commune) => normalizeSearch(commune.name).includes(normalizedQuery));
  }, [communes, zoneQuery]);
  const visibleSubjects = useMemo(() => {
    return subjects.filter((subject) => matchesSearch(subject.name, subjectQuery));
  }, [subjects, subjectQuery]);
  const visibleLevels = useMemo(() => {
    return levels.filter((level) => matchesSearch(level.name, levelQuery));
  }, [levels, levelQuery]);
  const selectedSubjectCount = useMemo(
    () => Object.values(selectedSubjects).filter(Boolean).length,
    [selectedSubjects],
  );
  const selectedLevelCount = useMemo(
    () => Object.values(selectedLevels).filter(Boolean).length,
    [selectedLevels],
  );
  const selectedSubjectItems = useMemo(
    () => subjects.filter((subject) => selectedSubjects[subject.id]),
    [subjects, selectedSubjects],
  );
  const selectedLevelItems = useMemo(
    () => levels.filter((level) => selectedLevels[level.id]),
    [levels, selectedLevels],
  );
  const preciseLevelOptions = useMemo(() => Object.fromEntries(
    SCHOOL_JOURNEYS.map((journey) => [journey, teacherPreciseLevelOptions(journey, selectedLevelItems)]),
  ) as Record<(typeof SCHOOL_JOURNEYS)[number], string[]>, [selectedLevelItems]);
  const journeyCatalogStates = useMemo(() => {
    const eligibility: TeacherJourneyEligibility = {
      offersIvorianSystem: Boolean(offersIvorianSystem),
      offersFrenchSystem: Boolean(offersFrenchSystem),
      offersProfessionalTraining: Boolean(offersProfessionalTraining),
    };
    return TEACHER_JOURNEYS.map((journey) => {
      const enabled = eligibility[TEACHER_JOURNEY_CONFIG[journey].teacherField];
      const subjectCount = filterSubjectsForJourney(selectedSubjectItems, journey).length;
      const levelCount = filterLevelsForJourney(selectedLevelItems, journey).length;
      return {
        journey,
        enabled,
        label: TEACHER_JOURNEY_CONFIG[journey].shortLabel,
        subjectCount,
        levelCount,
        ready: !enabled || (subjectCount > 0 && levelCount > 0),
      };
    });
  }, [
    offersFrenchSystem,
    offersIvorianSystem,
    offersProfessionalTraining,
    selectedLevelItems,
    selectedSubjectItems,
  ]);

  const uploadPhoto = async (file?: File) => {
    setPhotoError(null);
    setPhotoSavedMessage("");
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const preparedFile = await prepareTeacherImageUpload(file, "profile");
      const formData = new FormData();
      formData.append("file", preparedFile);
      const res = await fetch("/api/admin/uploads/teacher-photo", {
        method: "POST",
        body: formData,
      });
      const responseText = await res.text();
      let data: { error?: string; photoUrl?: string } = {};
      if (responseText) {
        try {
          data = JSON.parse(responseText) as { error?: string; photoUrl?: string };
        } catch {
          // Vercel peut renvoyer une page ou une réponse vide si la taille HTTP est dépassée.
        }
      }
      if (!res.ok) {
        const fallbackMessage = res.status === 413
          ? "Photo trop lourde pour l'envoi. Utilisez une image de moins de 4 Mo."
          : "La photo n'a pas pu être enregistrée. Réessayez dans quelques instants.";
        throw new Error(data.error || fallbackMessage);
      }
      if (!data.photoUrl) {
        throw new Error("Le serveur n'a pas retourné la photo enregistrée. Réessayez.");
      }
      setValue("photoUrl", data.photoUrl, { shouldDirty: true, shouldValidate: true });
      setPhotoSavedMessage("Photo enregistrée. Le profil peut rester visible après validation.");
    } catch (e: any) {
      setPhotoError(e.message || "Erreur pendant l'upload de la photo.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const applyCvAnalysis = (fields: CvAnalysisFields, showToast = false, overwrite = false) => {
    let applied = 0;
    const applyString = (name: keyof CvAnalysisFields) => {
      const value = fields[name];
      if (typeof value !== "string" || !value.trim()) return;
      const currentValue = getValues(name as keyof FormValues);
      if (!overwrite && typeof currentValue === "string" && currentValue.trim()) return;
      setValue(name as any, value.trim(), { shouldDirty: true, shouldValidate: true });
      applied += 1;
    };
    applyString("fullName");
    applyString("email");
    applyString("phone");
    applyString("commune");
    applyString("quartier");
    applyString("jobTitle");
    applyString("bio");
    applyString("diploma");
    applyString("cvUrl");
    applyString("careerSummary");
    applyString("skills");
    applyString("workHistory");
    applyString("certifications");
    applyString("teachingAchievements");
    if (typeof fields.profileType === "string" && fields.profileType) {
      setValue("profileType", fields.profileType, { shouldDirty: true, shouldValidate: true });
      applied += 1;
    }
    if (typeof fields.experienceYears === "number" && Number.isFinite(fields.experienceYears) && (overwrite || !getValues("experienceYears"))) {
      setValue("experienceYears", fields.experienceYears, { shouldDirty: true, shouldValidate: true });
      applied += 1;
    }
    if (typeof fields.learnersCoached === "number" && Number.isFinite(fields.learnersCoached) && (overwrite || !getValues("learnersCoached"))) {
      setValue("learnersCoached", fields.learnersCoached, { shouldDirty: true, shouldValidate: true });
      applied += 1;
    }
    if (showToast) {
      setCvSavedMessage(applied
        ? `${formatQuantity(applied, "champ professionnel appliqué", "champs professionnels appliqués")}. Contrôlez puis enregistrez.`
        : "Aucun champ exploitable supplémentaire à appliquer.");
    }
  };

  const applyCvCatalogSuggestions = (analysis: CvAnalysisResult) => {
    const subjectMatches = subjects.filter((subject) => (
      (analysis.suggestedSubjects ?? []).some((suggestion) => (
        normalizeSearch(subject.name) === normalizeSearch(suggestion)
      ))
    ));
    const levelMatches = levels.filter((level) => (
      (analysis.suggestedLevels ?? []).some((suggestion) => {
        const levelName = normalizeSearch(level.name);
        const term = normalizeSearch(suggestion);
        return levelName === term || levelName.includes(term) || term.includes(levelName);
      })
    ));

    if (subjectMatches.length) {
      setSelectedSubjects((current) => ({
        ...current,
        ...Object.fromEntries(subjectMatches.map((subject) => [subject.id, true])),
      }));
      setPrimarySubject((current) => current ?? subjectMatches[0]?.id ?? null);
    }
    if (levelMatches.length) {
      setSelectedLevels((current) => ({
        ...current,
        ...Object.fromEntries(levelMatches.map((level) => [level.id, true])),
      }));
    }
    return { subjects: subjectMatches.length, levels: levelMatches.length };
  };

  const analyzeCv = async (file?: File) => {
    setCvError(null);
    setCvSavedMessage("");
    if (!file) return;
    const lowerName = file.name.toLowerCase();
    const allowed = [".pdf", ".docx", ".txt", ".md"].some((extension) => lowerName.endsWith(extension));
    if (!allowed) {
      setCvError("Format non autorisé. Utilisez PDF texte, DOCX, TXT ou MD.");
      return;
    }
    if (file.size > MAX_CV_SIZE) {
      setCvError("CV trop lourd. Taille maximale autorisée : 4 Mo.");
      return;
    }
    if (file.size <= 0) {
      setCvError("CV vide ou invalide.");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);
    setAnalyzingCv(true);
    try {
      const res = await fetch("/api/admin/teachers/analyze-cv", {
        method: "POST",
        body: formData,
      });
      const responseText = await res.text();
      let data: CvAnalysisResult & { error?: string } = { fields: {} };
      if (responseText) {
        try {
          data = JSON.parse(responseText) as CvAnalysisResult & { error?: string };
        } catch {
          // Une erreur d'infrastructure ne doit jamais exposer un message JSON technique à l'admin.
        }
      }
      if (!res.ok) {
        const fallback = res.status === 413
          ? "CV trop lourd pour l'envoi. Utilisez un fichier de moins de 4 Mo."
          : "L'analyse du CV n'a pas pu aboutir. Réessayez dans quelques instants.";
        throw new Error(data.error || fallback);
      }
      if (!data.fields || !Object.keys(data.fields).length) {
        throw new Error("Aucune information professionnelle fiable n'a été extraite de ce CV.");
      }
      setCvAnalysis(data);
      applyCvAnalysis({ ...data.fields, cvUrl: data.cvUrl });
      const catalogMatches = applyCvCatalogSuggestions(data);
      setCvSavedMessage(`CV analysé : profil prérempli${catalogMatches.subjects || catalogMatches.levels ? `, ${formatQuantity(catalogMatches.subjects, "matière")} et ${formatQuantity(catalogMatches.levels, "niveau", "niveaux")}` : ""}.`);
    } catch (e: any) {
      setCvError(e.message || "Erreur pendant l'analyse du CV.");
    } finally {
      setAnalyzingCv(false);
    }
  };

  const onSubmit = async (values: FormValues) => {
    if (Object.values(selectedSubjects).every((v) => !v)) {
      toast.error("Sélectionnez au moins une matière");
      return;
    }
    if (!primarySubject) {
      toast.error("Définissez une matière principale");
      return;
    }
    if (Object.values(selectedLevels).every((v) => !v)) {
      toast.error("Sélectionnez au moins un niveau enseigné");
      return;
    }
    const preciseLevels = SCHOOL_JOURNEYS.flatMap((journey) => {
      const enabled = journey === "ivoirien" ? values.offersIvorianSystem : values.offersFrenchSystem;
      return enabled ? filterSubjectsForJourney(selectedSubjectItems, journey).flatMap((subject) => (
        preciseLevelOptions[journey]
          .filter((className) => selectedPreciseLevels[`${journey}:${className}:${subject.id}`])
          .map((className) => ({ journey, className, subjectId: subject.id }))
      )) : [];
    });
    if (values.status === "ACTIVE" && values.portalAccessEnabled) {
      const missing = SCHOOL_JOURNEYS.find((journey) => {
        const enabled = journey === "ivoirien" ? values.offersIvorianSystem : values.offersFrenchSystem;
        return enabled && !preciseLevels.some((item) => item.journey === journey);
      });
      if (missing) {
        setActiveTab("matieres");
        toast.error(`Associez au moins une matière à une classe exacte dans le système ${missing === "ivoirien" ? "ivoirien" : "français"}.`);
        return;
      }
    }
    if (values.status === "ACTIVE" && countAvailabilitySlots(availability) === 0) {
      toast.error("Un professeur actif doit avoir au moins un créneau de 2h disponible.");
      return;
    }
    if (values.portalAccessEnabled) {
      const loginPhone = values.portalPhone?.trim() || values.phone?.trim();
      const portalPassword = values.portalPassword?.trim();
      if (!loginPhone) {
        toast.error("Ajoutez le téléphone de connexion du professeur.");
        return;
      }
      if ((mode === "create" || !initial?.hasPortalPassword) && !portalPassword) {
        toast.error("Définissez un mot de passe temporaire pour le professeur.");
        return;
      }
      if (portalPassword && !isPasswordCompliant(portalPassword)) {
        toast.error(`Le mot de passe professeur doit contenir au moins ${PASSWORD_MIN_LENGTH} caractères, une lettre et un chiffre.`);
        return;
      }
    }
    const passwordResetRequested = mode === "edit" && Boolean(values.portalPassword?.trim());
    const normalizedPasswordVerificationReference = normalizeIdentityVerificationReference(
      passwordVerificationReference,
    );
    if (
      passwordResetRequested
      && (
        !passwordIdentityVerified
        || !passwordVerificationMethod
        || !isSafeIdentityVerificationReference(normalizedPasswordVerificationReference)
      )
    ) {
      setActiveTab("acces");
      toast.error("Confirmez l'identité du professeur, la méthode et une référence interne non sensible.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...values,
        ...(passwordResetRequested ? {
          identityVerified: passwordIdentityVerified,
          verificationMethod: passwordVerificationMethod,
          verificationReference: normalizedPasswordVerificationReference,
        } : {}),
        subjects: Object.entries(selectedSubjects)
          .filter(([, v]) => v)
          .map(([id]) => ({ subjectId: id, isPrimary: id === primarySubject })),
        levels: Object.entries(selectedLevels).filter(([, v]) => v).map(([id]) => ({ levelId: id })),
        preciseLevels,
        zones: Object.entries(selectedZones).filter(([, v]) => v).map(([id]) => ({ communeId: id })),
        availability,
      };

      const url = mode === "create" ? "/api/admin/teachers" : `/api/admin/teachers/${teacherId}`;
      const method = mode === "create" ? "POST" : "PATCH";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const responseText = await res.text();
      let data: { id?: string; error?: string; passwordEmail?: { ok?: boolean; message?: string } | null } = {};
      if (responseText) {
        try {
          data = JSON.parse(responseText) as { id?: string; error?: string; passwordEmail?: { ok?: boolean; message?: string } | null };
        } catch {
          // Une réponse d'infrastructure non JSON ne doit pas masquer le vrai échec.
        }
      }
      if (!res.ok) {
        throw new Error(data.error || `L'enregistrement a échoué (code ${res.status}).`);
      }
      const saveParams = new URLSearchParams();
      saveParams.set(mode === "create" ? "created" : "updated", "1");
      if (data.passwordEmail) {
        saveParams.set("passwordEmail", data.passwordEmail.ok ? "ok" : "pending");
      }
      if (mode === "create" && data.id) {
        window.location.assign(`/admin/professeurs/${data.id}?${saveParams.toString()}`);
      } else {
        window.location.assign(`/admin/professeurs/${teacherId}?${saveParams.toString()}`);
      }
    } catch (e: any) {
      toast.error(e.message || "Erreur lors de l'enregistrement");
    } finally {
      setSaving(false);
    }
  };

  const updateAvailability = (dayKey: string, slotKey: string, value: boolean) => {
    setAvailability((prev) => ({
      ...prev,
      [dayKey]: { ...prev[dayKey], [slotKey]: value },
    }));
  };

  const onInvalid = (validationErrors: FieldErrors<FormValues>) => {
    const firstField = Object.keys(validationErrors)[0] as keyof FormValues | undefined;
    const firstError = firstField ? validationErrors[firstField] : undefined;
    const message = typeof firstError?.message === "string"
      ? firstError.message
      : "Vérifiez les champs obligatoires avant d'enregistrer.";

    if (firstField) setActiveTab(FIELD_TAB[firstField] ?? "infos");
    toast.error(`Enregistrement impossible : ${message}`);
  };
  const setDayAvailability = (dayKey: string, value: boolean) => {
    setAvailability((prev) => ({
      ...prev,
      [dayKey]: TWO_HOUR_SLOTS.reduce<Record<string, boolean>>((acc, slot) => {
        acc[slot.key] = value;
        return acc;
      }, {}),
    }));
  };
  const setSlotAcrossDays = (slotKey: string, value: boolean) => {
    setAvailability((prev) => {
      const next = { ...prev };
      for (const day of WEEK_DAYS) {
        next[day.key] = { ...next[day.key], [slotKey]: value };
      }
      return next;
    });
  };
  const setAvailabilityPreset = (preset: "weekdays" | "weekends" | "evenings" | "clear") => {
    if (preset === "clear") {
      setAvailability(createEmptyAvailability());
      return;
    }
    setAvailability((prev) => {
      const next = createEmptyAvailability();
      const dayKeys = preset === "weekends"
        ? ["sat", "sun"]
        : preset === "weekdays"
          ? ["mon", "tue", "wed", "thu", "fri"]
          : WEEK_DAYS.map((day) => day.key);
      const slotKeys = preset === "evenings" ? ["18-20", "20-22"] : TWO_HOUR_SLOTS.map((slot) => slot.key);

      for (const dayKey of dayKeys) {
        next[dayKey] = { ...prev[dayKey] };
        for (const slotKey of slotKeys) next[dayKey][slotKey] = true;
      }
      return next;
    });
  };
  const selectedAvailabilityCount = countAvailabilitySlots(availability);
  const selectedAvailabilityHours = selectedAvailabilityCount * 2;
  const daysWithAvailability = WEEK_DAYS.filter((day) => TWO_HOUR_SLOTS.some((slot) => availability[day.key]?.[slot.key])).length;

  return (
    <form onSubmit={handleSubmit(onSubmit as any, onInvalid)} className="space-y-5">
      <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as TeacherFormTab)} className="w-full">
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 border border-violet-100 bg-white p-1">
          <TabsTrigger value="infos">Informations</TabsTrigger>
          <TabsTrigger value="acces">Accès prof</TabsTrigger>
          <TabsTrigger value="pro">Pro</TabsTrigger>
          <TabsTrigger value="matieres">Matières & Niveaux</TabsTrigger>
          <TabsTrigger value="dispo">Disponibilités</TabsTrigger>
          <TabsTrigger value="zones">Zones</TabsTrigger>
          <TabsTrigger value="tarifs">Finance</TabsTrigger>
          <TabsTrigger value="eval">Évaluation</TabsTrigger>
        </TabsList>

        {/* INFOS */}
        <TabsContent value="infos">
          <Card>
            <CardHeader><CardTitle className="text-base">Informations personnelles</CardTitle></CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <div className="grid gap-4 rounded-lg border border-[#DDE3EE] bg-white p-3 sm:grid-cols-[112px_minmax(0,1fr)] sm:p-4">
                  <div className="flex justify-center sm:justify-start">
                    <ProfessorImage photoUrl={photoUrl} name={previewName} size="lg" shape="circle" verified={Boolean(badgeVerified)} />
                  </div>
                  <div className="min-w-0 flex-1 space-y-3">
                    <div>
                      <Label>Photo réelle du professeur *</Label>
                      <p className="text-xs text-muted-foreground">
                        Importez la photo depuis le téléphone ou l'ordinateur. Elle est enregistrée automatiquement avant la création du professeur.
                      </p>
                    </div>
                    <input
                      id="teacher-photo"
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(event) => {
                        const file = event.currentTarget.files?.[0];
                        event.currentTarget.value = "";
                        void uploadPhoto(file);
                      }}
                    />
                    <label
                      htmlFor="teacher-photo"
                      data-admin-teacher-photo-uploader
                      data-drag-active={photoDragActive ? "true" : "false"}
                      className={cn(
                        "flex min-h-[8.5rem] cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed bg-[#F8FAFD] px-4 py-5 text-center transition",
                        photoDragActive ? "border-[#111B4D] bg-[#F3F6FB]" : "border-[#B9C4D5] hover:border-[#111B4D] hover:bg-white",
                      )}
                      onDragEnter={(event) => {
                        event.preventDefault();
                        setPhotoDragActive(true);
                      }}
                      onDragOver={(event) => {
                        event.preventDefault();
                        setPhotoDragActive(true);
                      }}
                      onDragLeave={(event) => {
                        event.preventDefault();
                        setPhotoDragActive(false);
                      }}
                      onDrop={(event) => {
                        event.preventDefault();
                        setPhotoDragActive(false);
                        void uploadPhoto(event.dataTransfer.files?.[0]);
                      }}
                    >
                      <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-white text-[#111B4D] shadow-sm">
                        {uploadingPhoto ? <Loader2 className="h-5 w-5 animate-spin" /> : <UploadCloud className="h-5 w-5" />}
                      </span>
                      <span className="text-sm font-black text-[#111827]">
                        {uploadingPhoto ? "Import de la photo..." : photoUrl ? "Changer la photo du professeur" : "Ajouter la photo du professeur"}
                      </span>
                      <span className="max-w-md text-xs font-semibold leading-5 text-[#64748B]">
                        Choisissez la photo : elle est optimisée automatiquement avant l'envoi. Cliquez ici ou glissez-la dans cette zone.
                      </span>
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" variant="outline" size="sm" onClick={() => document.getElementById("teacher-photo")?.click()} disabled={uploadingPhoto}>
                        {uploadingPhoto ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Camera className="mr-2 h-4 w-4" />}
                        {photoUrl ? "Choisir une autre photo" : "Choisir une photo"}
                      </Button>
                      {photoUrl && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setValue("photoUrl", "", { shouldDirty: true, shouldValidate: true });
                            setPhotoError(isPublicVisibleTeacherStatus(status)
                              ? "Photo supprimée : passez le professeur en inactif ou ajoutez une nouvelle photo avant d'enregistrer."
                              : null);
                          }}
                        >
                          <Trash2 className="mr-2 h-4 w-4" />
                          Supprimer
                        </Button>
                      )}
                    </div>
                    <details className="rounded-lg border border-[#E3E8F2] bg-[#F8FAFD] px-3 py-2" data-admin-teacher-photo-advanced-url>
                      <summary className="cursor-pointer text-xs font-black text-[#111B4D]">Option avancée : coller une URL de photo</summary>
                      <Input {...register("photoUrl")} placeholder="Photo enregistrée automatiquement après import" className="mt-2 max-w-xl bg-white" />
                    </details>
                    {errors.photoUrl?.message && <p className="text-xs font-medium text-destructive">{errors.photoUrl.message}</p>}
                    {photoError && <p className="text-xs font-medium text-destructive">{photoError}</p>}
                    {photoSavedMessage && (
                      <p
                        className="rounded-lg border border-[#DDE6F7] bg-white px-3 py-2 text-xs font-semibold text-[#111B4D]"
                        data-admin-teacher-photo-saved-state
                      >
                        {photoSavedMessage}
                      </p>
                    )}
                    {activeWithoutPhoto && !errors.photoUrl?.message && (
                      <p className="text-xs font-medium text-amber-700">
                        Un professeur actif n'apparait jamais publiquement sans vraie photo. Ajoutez une photo ou changez son statut.
                      </p>
                    )}
                  </div>
                </div>
              </div>
              <Field label="Nom complet" error={errors.fullName?.message} required>
                <Input {...register("fullName")} placeholder="Traoré Issa" />
              </Field>
              <Field label="Nom professionnel">
                <Input {...register("professionalName")} placeholder="M. Traoré" />
              </Field>
              <Field label="Téléphone" error={errors.phone?.message} required>
                <Input {...register("phone")} placeholder="+225 07 00 00 00 00" />
              </Field>
              <Field label="Email">
                <Input type="email" {...register("email")} placeholder="prof@competence.ci" />
              </Field>
              <Field label="Commune">
                <Controller control={control} name="commune" render={({ field }) => (
                  <SearchableCatalogSelect
                    name="commune"
                    value={field.value ?? ""}
                    onValueChange={field.onChange}
                    placeholder="Rechercher ou choisir une commune"
                    searchPlaceholder="Tapez une ville ou commune..."
                    emptyLabel="Aucune commune trouvée"
                    allLabel="Aucune commune principale"
                    groups={communeSelectionGroups}
                    triggerClassName="min-h-10"
                  />
                )} />
              </Field>
              <Field label="Quartier">
                <Controller control={control} name="quartier" render={({ field }) => (
                  <SearchableCatalogSelect
                    name="quartier"
                    value={field.value ?? ""}
                    onValueChange={field.onChange}
                    placeholder="Rechercher ou saisir un quartier"
                    searchPlaceholder="Tapez le quartier..."
                    emptyLabel="Aucun quartier référencé"
                    allLabel="Aucun quartier principal"
                    groups={quarterSelectionGroups}
                    allowCustomValue
                    customValueLabel="Utiliser ce quartier"
                    triggerClassName="min-h-10"
                  />
                )} />
              </Field>
              <Field label="Adresse approx. (indice)">
                <Input {...register("addressHint")} placeholder="Près de la pharmacie..." />
              </Field>
              <Field label="Statut">
                <Controller control={control} name="status" render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ACTIVE">Actif</SelectItem>
                      <SelectItem value="INACTIVE">Inactif</SelectItem>
                      <SelectItem value="SUSPENDED">Suspendu</SelectItem>
                      <SelectItem value="PENDING">En attente</SelectItem>
                      <SelectItem value="TEMPORARILY_SUSPENDED">Suspendu temporairement</SelectItem>
                      <SelectItem value="PERMANENTLY_SUSPENDED">Suspendu définitivement</SelectItem>
                      <SelectItem value="OBSERVATION">En observation</SelectItem>
                      <SelectItem value="REPLACEABLE">Remplaçable</SelectItem>
                      <SelectItem value="PRIORITY">Prioritaire</SelectItem>
                      <SelectItem value="BLACKLISTED">Blacklisté</SelectItem>
                    </SelectContent>
                  </Select>
                )} />
              </Field>
              <Field label="Mis en avant">
                <Controller control={control} name="featured" render={({ field }) => (
                  <Switch aria-label="Mettre ce professeur en avant" checked={field.value} onCheckedChange={field.onChange} />
                )} />
              </Field>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ACCÈS PROFESSEUR */}
        <TabsContent value="acces">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="h-4 w-4 text-violet-700" />
                Accès à la plateforme professeur
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Le professeur ne s'inscrit pas publiquement. L'administration active un accès léger avec téléphone et mot de passe, sans code de validation.
              </p>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Controller control={control} name="portalAccessEnabled" render={({ field }) => (
                  <label className={`flex cursor-pointer flex-col gap-3 rounded-lg border p-4 transition sm:flex-row sm:items-center sm:justify-between ${field.value ? "border-violet-200 bg-violet-50 text-violet-950" : "border-violet-100 bg-white"}`}>
                    <div>
                      <p className="text-sm font-black text-foreground">Activer l'espace professeur</p>
                      <p className="mt-1 text-xs font-semibold leading-5 text-muted-foreground">
                        Le professeur peut consulter ses missions, ses disponibilités, ses paiements, ses notifications, ses avis et son profil.
                      </p>
                    </div>
                    <Switch aria-label="Activer l’espace professeur" checked={!!field.value} onCheckedChange={field.onChange} />
                  </label>
                )} />
              </div>

              <Field label="Téléphone de connexion" error={errors.portalPhone?.message}>
                <Input {...register("portalPhone")} placeholder="+225 07 00 00 00 00" disabled={!portalAccessEnabled} />
                <p className="text-xs font-medium leading-5 text-muted-foreground">
                  Ce numéro est l'identifiant du professeur sur /professeur. Aucun code de validation n'est demandé.
                </p>
              </Field>
              <Field
                label={mode === "create" ? "Mot de passe temporaire" : "Nouveau mot de passe temporaire"}
                error={errors.portalPassword?.message}
              >
                <PasswordInput
                  {...register("portalPassword")}
                  autoComplete="new-password"
                  placeholder={mode === "create" ? "Ex : Professeur2026" : "Laisser vide pour conserver l'ancien"}
                  disabled={!portalAccessEnabled}
                />
                {showPortalPasswordRules && (
                  <PasswordRuleList
                    rules={portalPasswordRules}
                    columnsClassName="sm:grid-cols-3"
                    data-admin-teacher-portal-password-rules
                  />
                )}
                <p className="text-xs font-medium leading-5 text-muted-foreground">
                  Transmettez-le directement au professeur. Il reste valable {TEMPORARY_PASSWORD_TTL_HOURS} heures et pour une seule première connexion, puis le professeur doit créer son mot de passe personnel.
                </p>
              </Field>

              {teacherPasswordResetRequested && (
                <div className="space-y-4 rounded-xl border border-[#DCE5F2] bg-[#F8FAFC] p-4">
                  <div className="flex items-start gap-3">
                    <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#111B4D]" aria-hidden="true" />
                    <div>
                      <p className="text-sm font-bold text-[#111827]">Vérification d'identité obligatoire</p>
                      <p id="teacher-password-verification-help" className="mt-1 text-xs font-medium leading-5 text-[#64748B]">
                        Avant la remise du nouveau mot de passe, consignez la méthode utilisée et uniquement la référence interne du dossier d'assistance.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="teacher-password-verification-method">Méthode de vérification</Label>
                    <select
                      id="teacher-password-verification-method"
                      value={passwordVerificationMethod}
                      onChange={(event) => setPasswordVerificationMethod(event.target.value)}
                      disabled={saving}
                      required
                      aria-describedby="teacher-password-verification-help"
                      className="flex h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-[#111827] shadow-sm outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <option value="">Sélectionner une méthode</option>
                      {CLIENT_IDENTITY_VERIFICATION_METHOD_OPTIONS.map((method) => (
                        <option key={method.value} value={method.value}>{method.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="teacher-password-verification-reference">Référence interne</Label>
                    <Input
                      id="teacher-password-verification-reference"
                      value={passwordVerificationReference}
                      onChange={(event) => setPasswordVerificationReference(event.target.value)}
                      minLength={IDENTITY_VERIFICATION_REFERENCE_MIN_LENGTH}
                      maxLength={IDENTITY_VERIFICATION_REFERENCE_MAX_LENGTH}
                      required
                      disabled={saving}
                      autoComplete="off"
                      aria-describedby="teacher-password-verification-reference-help"
                      placeholder="Ex. SUP-1842 ou PROF/2026/2481"
                    />
                    <p id="teacher-password-verification-reference-help" className="text-xs font-medium leading-5 text-[#64748B]">
                      {IDENTITY_VERIFICATION_REFERENCE_MIN_LENGTH} à {IDENTITY_VERIFICATION_REFERENCE_MAX_LENGTH} caractères. Aucun email, téléphone, numéro de pièce ni code secret.
                    </p>
                  </div>

                  <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-[#CBD7E8] bg-white p-3 text-sm font-semibold leading-5 text-[#111827]">
                    <input
                      type="checkbox"
                      checked={passwordIdentityVerified}
                      onChange={(event) => setPasswordIdentityVerified(event.target.checked)}
                      disabled={saving}
                      required
                      className="mt-0.5 h-4 w-4 rounded border-[#94A3B8] text-[#111B4D] focus:ring-[#111B4D]"
                    />
                    <span>Je confirme avoir vérifié l'identité du professeur avant de créer cet accès temporaire.</span>
                  </label>
                </div>
              )}

              <div className="sm:col-span-2 grid gap-3 rounded-lg border border-violet-100 bg-violet-50/45 p-4">
                <div className="flex items-start gap-3">
                  <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-violet-700" />
                  <div>
                    <p className="text-sm font-black text-foreground">Règle d'accès</p>
                    <p className="mt-1 text-sm font-medium leading-6 text-muted-foreground">
                      Le professeur utilise uniquement son numéro de téléphone et le mot de passe communiqué par l'administration. Il ne peut pas modifier ses tarifs, créer des réservations ou accéder aux données d'autres professeurs.
                    </p>
                    {mode === "edit" && initial?.hasPortalPassword && portalAccessEnabled && (
                      <p className="mt-2 text-xs font-bold text-violet-900">
                        Un mot de passe est déjà enregistré. Saisissez-en un nouveau uniquement pour le réinitialiser.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* PRO */}
        <TabsContent value="pro">
          <Card>
            <CardHeader><CardTitle className="text-base">Informations professionnelles</CardTitle></CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Field label="Titre professionnel" error={errors.jobTitle?.message} required>
                <Input {...register("jobTitle")} placeholder="Professeur de Mathématiques" />
              </Field>
              <Field label="Années d'expérience">
                <Input type="number" min={0} {...register("experienceYears")} />
              </Field>
              <Field label="Diplôme principal">
                <Input {...register("diploma")} placeholder="Master Mathématiques" />
              </Field>
              <Field label="CV (URL)">
                <Input {...register("cvUrl")} placeholder="https://..." />
              </Field>
              <Field label="Apprenants encadrés">
                <Input type="number" min={0} {...register("learnersCoached")} placeholder="Ex : 120" />
              </Field>
              <Field label="Type de profil">
                <Controller control={control} name="profileType" render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ENSEIGNANT">Enseignant</SelectItem>
                      <SelectItem value="ETUDIANT">Étudiant</SelectItem>
                      <SelectItem value="REPETITEUR">Répétiteur</SelectItem>
                      <SelectItem value="FORMATEUR">Formateur</SelectItem>
                      <SelectItem value="PROFESSIONNEL">Professionnel</SelectItem>
                    </SelectContent>
                  </Select>
                )} />
              </Field>
              <div className="sm:col-span-2 rounded-lg border border-[#D8DEE9] bg-white p-4">
                <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#111B4D] text-white">
                        <ScanText className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-[#111827]">Moteur CV professionnel</h3>
                        <p className="mt-1 text-sm leading-6 text-muted-foreground">
                          Chargez un CV PDF texte, DOCX, TXT ou MD (4 Mo maximum). Le moteur structure les faits, retire les répétitions, professionnalise la présentation et signale ce qui manque sans inventer de diplôme, d'expérience ni de résultat. Le document source reste privé.
                        </p>
                      </div>
                    </div>
                    <input
                      id="teacher-cv-analysis"
                      type="file"
                      accept={CV_ACCEPT}
                      className="hidden"
                      onChange={(event) => {
                        analyzeCv(event.target.files?.[0]);
                        event.currentTarget.value = "";
                      }}
                    />
                  </div>
                  <div className="flex flex-wrap gap-2 lg:justify-end">
                    <Button type="button" variant="outline" asChild disabled={analyzingCv}>
                      <label htmlFor="teacher-cv-analysis" className="cursor-pointer">
                        {analyzingCv ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <UploadCloud className="mr-2 h-4 w-4" />
                        )}
                        {analyzingCv ? "Analyse en cours" : "Charger un CV"}
                      </label>
                    </Button>
                    {cvAnalysis?.fields && (
                      <Button type="button" variant="ghost" onClick={() => {
                        applyCvAnalysis({ ...cvAnalysis.fields, cvUrl: cvAnalysis.cvUrl }, true, true);
                        applyCvCatalogSuggestions(cvAnalysis);
                      }}>
                        <FileText className="mr-2 h-4 w-4" />
                        Remplacer par l'analyse
                      </Button>
                    )}
                  </div>
                </div>
                {cvError && (
                  <p className="mt-3 rounded-lg border border-red-100 bg-white px-3 py-2 text-sm font-semibold text-red-700">
                    {cvError}
                  </p>
                )}
                {cvSavedMessage && (
                  <p
                    className="mt-3 rounded-lg border border-[#DDE6F7] bg-white px-3 py-2 text-sm font-semibold text-[#111B4D]"
                    data-admin-teacher-cv-saved-state
                  >
                    {cvSavedMessage}
                  </p>
                )}
                {cvAnalysis && (
                  <div className="mt-4 space-y-3">
                    <div className="flex items-start gap-2 rounded-lg border border-[#CAD7F2] bg-white px-3 py-2 text-sm font-semibold text-[#111B4D]">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>
                        {Object.values(cvAnalysis.fields ?? {}).filter((value) => value !== undefined && value !== null && value !== "").length} champs professionnels ont été remplis automatiquement. Vous pouvez les contrôler puis enregistrer le professeur.
                        Les matières et niveaux détectés sont présélectionnés, mais restent à confirmer avant l'enregistrement.
                      </span>
                    </div>
                    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_18rem]">
                    <div className="rounded-lg border border-[#E3E8F2] bg-white p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary" className="bg-white text-[#111B4D] ring-1 ring-[#D8DEE9]">
                          {cvAnalysis.filename || "CV analysé"}
                        </Badge>
                        <Badge variant="secondary" className="bg-white text-[#111B4D] ring-1 ring-[#D8DEE9]">
                          Confiance {cvAnalysis.confidence ?? 0}%
                        </Badge>
                        {cvAnalysis.cvUrl && (
                          <a
                            href={cvAnalysis.cvUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex min-h-8 items-center gap-1 rounded-md border border-[#D8DEE9] px-2 text-xs font-semibold text-[#111B4D] hover:bg-[#F7F8FA]"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            Voir le CV source
                          </a>
                        )}
                        <span className="text-xs font-semibold text-muted-foreground">
                          {cvAnalysis.extractedCharacters ?? 0} caractères extraits
                        </span>
                        {!!cvAnalysis.generatedFields?.length && (
                          <Badge variant="outline" className="border-[#CAD7F2] bg-white text-[#111B4D]">
                            Biographie générée depuis les faits du CV
                          </Badge>
                        )}
                      </div>
                      {((cvAnalysis.suggestedSubjects?.length ?? 0) > 0 || (cvAnalysis.suggestedLevels?.length ?? 0) > 0) && (
                        <div className="mt-3 grid gap-2 sm:grid-cols-2">
                          <SuggestionSummary label="Matières suggérées" values={cvAnalysis.suggestedSubjects ?? []} />
                          <SuggestionSummary label="Niveaux suggérés" values={cvAnalysis.suggestedLevels ?? []} />
                        </div>
                      )}
                      <div className="mt-3">
                        <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Champs prêts à valider</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                        {Object.entries(cvAnalysis.fields ?? {}).map(([key, value]) => {
                          if (value === undefined || value === null || value === "") return null;
                          const label = CV_FIELD_LABELS[key as keyof CvAnalysisFields] ?? key;
                          return (
                            <Badge key={key} variant="outline" className="border-[#CAD7F2] bg-[#F8FAFD] text-[#111B4D]">{label}</Badge>
                          );
                        })}
                        </div>
                      </div>
                      <div className="mt-4 border-t border-[#E3E8F2] pt-4">
                        <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Dossier structuré sans doublons</p>
                        <div className="mt-3 grid gap-3 sm:grid-cols-2">
                          {(cvAnalysis.detectedSections ?? []).map((section) => (
                            <div key={section.label} className="rounded-lg border border-[#E3E8F2] bg-[#F8FAFD] p-3">
                              <p className="text-xs font-bold text-[#111B4D]">{section.label}</p>
                              <ul className="mt-2 space-y-1.5 text-xs font-medium leading-5 text-[#475569]">
                                {section.items.map((item) => <li key={item} className="flex gap-2"><span aria-hidden="true">•</span><span>{item}</span></li>)}
                              </ul>
                            </div>
                          ))}
                        </div>
                      </div>
                      {!!cvAnalysis.warnings?.length && (
                        <div className="mt-3 space-y-1 text-xs font-semibold text-amber-700">
                          {cvAnalysis.warnings.map((warning) => (
                            <p key={warning}>{warning}</p>
                          ))}
                        </div>
                      )}
                      {!!cvAnalysis.missingCriticalFields?.length && (
                        <div className="mt-3 rounded-lg border border-amber-200 bg-white px-3 py-2 text-xs font-semibold leading-5 text-amber-800">
                          À compléter pendant l'entretien : {cvAnalysis.missingCriticalFields.join(" · ")}.
                        </div>
                      )}
                    </div>
                    <div className="rounded-lg border border-[#E3E8F2] bg-white p-3">
                      <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Contrôle qualité</p>
                      <div className="mt-2 space-y-2">
                        <p className="text-xs font-semibold leading-5 text-[#475569]">Confiance documentaire : {cvAnalysis.confidence ?? 0}%</p>
                        <p className="text-xs font-semibold leading-5 text-[#475569]">Volume analysé : {cvAnalysis.extractedCharacters ?? 0} caractères</p>
                        {!cvAnalysis.detectedSections?.length ? (
                          <p className="text-xs leading-5 text-muted-foreground">
                            Aucune section structurée détectée. Les champs restent modifiables manuellement.
                          </p>
                        ) : <p className="text-xs font-semibold leading-5 text-emerald-700">Les informations détaillées apparaissent une seule fois dans le dossier structuré.</p>}
                      </div>
                    </div>
                    </div>
                  </div>
                )}
              </div>
              <div className="sm:col-span-2">
                <Field label="Bio" error={errors.bio?.message} required>
                  <Textarea rows={5} {...register("bio")} placeholder="Présentation pédagogique..." />
                </Field>
              </div>
              <div className="sm:col-span-2">
                <Field label="Résumé carrière / mini CV">
                  <Textarea
                    rows={4}
                    {...register("careerSummary")}
                    placeholder="Ex : 10 ans d'expérience entre lycée, soutien à domicile et préparation concours. Méthode orientée résultats, avec suivi des familles."
                  />
                </Field>
              </div>
              <div className="sm:col-span-2 grid gap-4 lg:grid-cols-2">
                <Field label="Compétences clés">
                  <Textarea
                    rows={5}
                    {...register("skills")}
                    placeholder={"Une compétence par ligne\nPréparation BAC série D\nRemise à niveau adulte\nMéthodologie intensive"}
                  />
                </Field>
                <Field label="Parcours et expériences">
                  <Textarea
                    rows={5}
                    {...register("workHistory")}
                    placeholder={"Une expérience par ligne\n2018-2024 - Encadrement Terminale à Cocody\nFormateur vacataire en soutien scolaire\nPréparation concours INP-HB / ENS"}
                  />
                </Field>
                <Field label="Certifications / preuves">
                  <Textarea
                    rows={4}
                    {...register("certifications")}
                    placeholder={"Un élément par ligne\nMaster vérifié\nDiplôme transmis à l'administration\nRéférences pédagogiques disponibles"}
                  />
                </Field>
                <Field label="Résultats et encadrements">
                  <Textarea
                    rows={4}
                    {...register("teachingAchievements")}
                    placeholder={"Un résultat par ligne\nPlusieurs élèves suivis jusqu'au BAC\nProgression moyenne constatée après 4 séances\nSuivi parent régulier"}
                  />
                </Field>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* MATIÈRES & NIVEAUX */}
        <TabsContent value="matieres">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Matières enseignées</CardTitle>
              <p className="text-sm text-muted-foreground">
                Recherchez rapidement une matière ou un niveau, cochez les choix du professeur, puis définissez la matière principale.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-[1.15rem] border border-[#CBD7EC] bg-[#F8FAFD] p-4 shadow-sm" data-admin-teacher-journey-locks>
                <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
                  <div>
                    <p className="text-sm font-black text-[#111B4D]">Systèmes enseignés et autorisés</p>
                    <p className="mt-1 text-sm font-medium leading-6 text-[#526070]">
                      Cochez uniquement les systèmes réellement couverts par le professeur. Un système décoché est verrouillé partout :
                      liste client, profil, réservation, paiement et remplacement.
                    </p>
                  </div>
                  <Badge variant="outline" className="w-fit border-[#111B4D]/15 bg-white text-[#111B4D]">
                    Hors système = action impossible
                  </Badge>
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-3">
                  <JourneyAuthorizationCard
                    control={control}
                    name="offersIvorianSystem"
                    label="Système ivoirien"
                    detail="CP1 à Terminale · grille ivoirienne officielle"
                  />
                  <JourneyAuthorizationCard
                    control={control}
                    name="offersFrenchSystem"
                    label="Système français"
                    detail="CP1 à Terminale · grille française officielle"
                  />
                  <JourneyAuthorizationCard
                    control={control}
                    name="offersProfessionalTraining"
                    label="Professionnel"
                    detail="Formations pour adultes et compétences métier"
                  />
                </div>
                {errors.offersIvorianSystem?.message && (
                  <p className="mt-2 text-xs font-semibold text-red-600">{errors.offersIvorianSystem.message}</p>
                )}
                <div className="mt-3 grid gap-2 sm:grid-cols-3" data-admin-teacher-journey-catalog-state>
                  {journeyCatalogStates.map((state) => (
                    <div
                      key={state.journey}
                      className={`rounded-lg border px-3 py-2 ${state.ready ? "border-[#DDE6F7] bg-white" : "border-amber-200 bg-amber-50"}`}
                      data-admin-teacher-journey-catalog={state.journey}
                      data-state={state.enabled ? (state.ready ? "ready" : "missing-catalog") : "locked"}
                    >
                      <p className={`text-xs font-black ${state.ready ? "text-[#111B4D]" : "text-amber-950"}`}>
                        {state.label} · {state.enabled ? state.ready ? "prêt" : "à compléter" : "verrouillé"}
                      </p>
                      <p className={`mt-1 text-[11px] font-semibold leading-4 ${state.ready ? "text-[#64748B]" : "text-amber-800"}`}>
                        {state.enabled
                          ? `${state.subjectCount} matière/compétence · ${state.levelCount} niveau/profil`
                          : "Invisible côté client et réservation impossible."}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
              <div className="grid gap-2 rounded-lg border border-violet-100 bg-white p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="search"
                    value={subjectQuery}
                    onChange={(event) => setSubjectQuery(event.target.value)}
                    placeholder="Tapez une matière : mathématiques, couture, génie civil..."
                    aria-label="Rechercher une matière enseignée"
                    className="h-11 rounded-lg border-violet-100 bg-white pl-9"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-muted-foreground">
                  <span>{visibleSubjects.length} / {subjects.length}</span>
                  <span className="rounded-full border border-violet-100 bg-white px-2 py-1 text-[#111B4D]">
                    {selectedSubjectCount} sélectionnée{selectedSubjectCount > 1 ? "s" : ""}
                  </span>
                  {subjectQuery && (
                    <button
                      type="button"
                      onClick={() => setSubjectQuery("")}
                      className="inline-flex min-h-8 items-center rounded-lg border border-violet-100 bg-white px-2 text-[#111B4D] transition hover:border-[#111B4D]"
                    >
                      Effacer
                    </button>
                  )}
                </div>
              </div>
              {selectedSubjectItems.length > 0 && (
                <div className="rounded-lg border border-violet-100 bg-white p-3">
                  <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                    Matières sélectionnées
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {selectedSubjectItems.map((subject) => (
                      <button
                        key={subject.id}
                        type="button"
                        onClick={() => {
                          setSelectedSubjects((prev) => ({ ...prev, [subject.id]: false }));
                          if (primarySubject === subject.id) setPrimarySubject(null);
                        }}
                        className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-[#CAD7F2] bg-white px-3 text-xs font-bold text-[#111B4D] transition hover:border-[#111B4D]"
                      >
                        <span>{subject.name}</span>
                        {primarySubject === subject.id && <span className="text-[10px] text-violet-700">Principale</span>}
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="grid gap-2 min-[420px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
                {visibleSubjects.map((s) => {
                  const checked = !!selectedSubjects[s.id];
                  return (
                    <label key={s.id} className={`flex min-h-12 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors ${checked ? "border-violet-200 bg-violet-50 text-violet-900" : "border-violet-100 bg-white hover:border-violet-200 hover:bg-violet-50/60"}`}>
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(v) => {
                          setSelectedSubjects((prev) => ({ ...prev, [s.id]: !!v }));
                          if (!v && primarySubject === s.id) setPrimarySubject(null);
                        }}
                      />
                      <span className="min-w-0 flex-1 leading-snug">{s.name}</span>
                      {checked && (
                        <button
                          type="button"
                          onClick={(e) => { e.preventDefault(); setPrimarySubject(s.id); }}
                          className={`shrink-0 rounded-full border px-2 py-1 text-[10px] font-bold leading-none ${primarySubject === s.id ? "border-[#111B4D] bg-[#111B4D] text-white" : "border-[#CAD7F2] bg-white text-[#111B4D] hover:border-[#111B4D]"}`}
                        >
                          {primarySubject === s.id ? "Principale" : "Définir principale"}
                        </button>
                      )}
                    </label>
                  );
                })}
                {visibleSubjects.length === 0 && (
                  <div className="rounded-lg border border-dashed border-violet-100 bg-white p-4 text-sm font-medium text-muted-foreground min-[420px]:col-span-2 sm:col-span-3 lg:col-span-4">
                    Aucune matière ne correspond à cette recherche.
                  </div>
                )}
              </div>
              <div className="border-t border-border pt-4">
                <p className="mb-2 text-sm font-medium text-foreground">Niveaux enseignés</p>
                <div className="mb-3 grid gap-2 rounded-lg border border-violet-100 bg-white p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      type="search"
                      value={levelQuery}
                      onChange={(event) => setLevelQuery(event.target.value)}
                      placeholder="Tapez un niveau : BAC, BTS, adulte, concours..."
                      aria-label="Rechercher un niveau enseigné"
                      className="h-11 rounded-lg border-violet-100 bg-white pl-9"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-muted-foreground">
                    <span>{visibleLevels.length} / {levels.length}</span>
                    <span className="rounded-full border border-violet-100 bg-white px-2 py-1 text-[#111B4D]">
                      {selectedLevelCount} sélectionné{selectedLevelCount > 1 ? "s" : ""}
                    </span>
                    {levelQuery && (
                      <button
                        type="button"
                        onClick={() => setLevelQuery("")}
                        className="inline-flex min-h-8 items-center rounded-lg border border-violet-100 bg-white px-2 text-[#111B4D] transition hover:border-[#111B4D]"
                      >
                        Effacer
                      </button>
                    )}
                  </div>
                </div>
                {selectedLevelItems.length > 0 && (
                  <div className="mb-3 rounded-lg border border-violet-100 bg-white p-3">
                    <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                      Niveaux sélectionnés
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {selectedLevelItems.map((level) => (
                        <button
                          key={level.id}
                          type="button"
                          onClick={() => setSelectedLevels((prev) => ({ ...prev, [level.id]: false }))}
                          className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-[#CAD7F2] bg-white px-3 text-xs font-bold text-[#111B4D] transition hover:border-[#111B4D]"
                        >
                          <span>{level.name}</span>
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <div className="grid gap-2 min-[420px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
                  {visibleLevels.map((l) => {
                    const checked = !!selectedLevels[l.id];
                    return (
                      <label key={l.id} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors ${checked ? "border-violet-200 bg-violet-50 text-violet-900" : "border-violet-100 bg-white hover:border-violet-200 hover:bg-violet-50/60"}`}>
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(v) => setSelectedLevels((prev) => ({ ...prev, [l.id]: !!v }))}
                        />
                        <span className="min-w-0 leading-snug">{l.name}</span>
                      </label>
                    );
                  })}
                  {visibleLevels.length === 0 && (
                    <div className="rounded-lg border border-dashed border-violet-100 bg-white p-4 text-sm font-medium text-muted-foreground min-[420px]:col-span-2 sm:col-span-3 lg:col-span-5">
                      Aucun niveau ne correspond à cette recherche.
                    </div>
                  )}
                </div>
                <div className="mt-5 rounded-xl border border-[#CBD7EC] bg-[#F8FAFD] p-4" data-teacher-precise-levels>
                  <p className="text-sm font-black text-[#111B4D]">Matière et classe exactes autorisées pour les missions</p>
                  <p className="mt-1 text-xs font-medium leading-5 text-[#475569]">
                    Cochez la classe sous chaque matière réellement enseignée. Une matière et une classe cochées
                    séparément plus haut ne créent pas de mission à elles seules. Les profils historiques restent
                    enregistrés, mais leurs combinaisons doivent être validées ici pour la V2.
                  </p>
                  <div className="mt-4 grid gap-4 lg:grid-cols-2">
                    {SCHOOL_JOURNEYS.map((journey) => {
                      const enabled = journey === "ivoirien" ? offersIvorianSystem : offersFrenchSystem;
                      const options = preciseLevelOptions[journey];
                      const eligibleSubjects = filterSubjectsForJourney(selectedSubjectItems, journey);
                      const selectedCount = eligibleSubjects.reduce((count, subject) => count + options.filter((className) => (
                        selectedPreciseLevels[`${journey}:${className}:${subject.id}`]
                      )).length, 0);
                      return (
                        <div key={journey} className="rounded-lg border border-[#DDE6F7] bg-white p-3">
                          <p className="text-sm font-bold text-[#111B4D]">
                            Système {journey === "ivoirien" ? "ivoirien" : "français"} · {enabled ? `${formatQuantity(selectedCount, "combinaison")}` : "désactivé"}
                          </p>
                          {!enabled ? (
                            <p className="mt-2 text-xs text-[#64748B]">Activez ce système pour choisir ses classes.</p>
                          ) : options.length === 0 || eligibleSubjects.length === 0 ? (
                            <p className="mt-2 text-xs font-medium text-amber-800">Sélectionnez d’abord une matière et des niveaux scolaires ci-dessus.</p>
                          ) : (
                            <div className="mt-3 space-y-3">
                              {eligibleSubjects.map((subject) => (
                                <div key={subject.id} className="rounded-lg border border-[#E3E8F2] bg-[#F8FAFD] p-2">
                                  <p className="text-xs font-black text-[#111B4D]">{subject.name}</p>
                                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                                    {options.map((className) => {
                                      const key = `${journey}:${className}:${subject.id}`;
                                      return (
                                        <label key={key} className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-[#E3E8F2] bg-white px-2 py-1.5 text-xs font-semibold text-[#111B4D]">
                                          <Checkbox
                                            checked={Boolean(selectedPreciseLevels[key])}
                                            onCheckedChange={(checked) => setSelectedPreciseLevels((current) => ({ ...current, [key]: checked === true }))}
                                          />
                                          <span>{className}</span>
                                        </label>
                                      );
                                    })}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                          {enabled && selectedCount === 0 && (
                            <p className="mt-2 text-xs font-semibold text-amber-800">À revalider : aucune combinaison matière-classe autorisée.</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* DISPONIBILITÉS */}
        <TabsContent value="dispo">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <CalendarClock className="h-4 w-4 text-violet-700" />
                Disponibilités détaillées du professeur
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Cochez les créneaux exacts du professeur. Une séance dure toujours 2 heures.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 rounded-lg border border-violet-100 bg-violet-50/45 p-4 lg:grid-cols-[1fr_auto] lg:items-center">
                <div className="grid gap-3 sm:grid-cols-3">
                  <AvailabilityMetric label="Créneaux ouverts" value={`${selectedAvailabilityCount}`} detail={`${selectedAvailabilityHours}h disponibles`} />
                  <AvailabilityMetric label="Jours couverts" value={`${daysWithAvailability}/7`} detail="Planning hebdomadaire" />
                  <AvailabilityMetric label="Durée séance" value="2h" detail="Chaque réservation suit ce format" />
                </div>
                <div className="grid gap-2 sm:grid-cols-2 lg:w-[360px]">
                  <Button type="button" variant="outline" className="justify-start rounded-lg bg-white" onClick={() => setAvailabilityPreset("weekdays")}>
                    Jours ouvrés
                  </Button>
                  <Button type="button" variant="outline" className="justify-start rounded-lg bg-white" onClick={() => setAvailabilityPreset("weekends")}>
                    Week-end
                  </Button>
                  <Button type="button" variant="outline" className="justify-start rounded-lg bg-white" onClick={() => setAvailabilityPreset("evenings")}>
                    Soirs
                  </Button>
                  <Button type="button" variant="ghost" className="justify-start rounded-lg" onClick={() => setAvailabilityPreset("clear")}>
                    Tout vider
                  </Button>
                </div>
              </div>
              {selectedAvailabilityCount === 0 && (
                <div className="flex items-start gap-2 rounded-lg border border-amber-100 bg-amber-50/80 p-3 text-sm text-amber-950">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  <p>
                    Aucun créneau défini. Un professeur actif ne pourra pas être enregistré sans au moins une disponibilité de 2h.
                  </p>
                </div>
              )}
              <div className="space-y-3 lg:hidden">
                {WEEK_DAYS.map((day) => {
                  const selectedCount = TWO_HOUR_SLOTS.filter((slot) => availability[day.key]?.[slot.key]).length;
                  return (
                    <section key={day.key} className="rounded-lg border border-violet-100 bg-white p-3">
                      <div className="mb-3 flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-foreground">{day.label}</p>
                          <p className="text-xs text-muted-foreground">{selectedCount} créneau{selectedCount > 1 ? "x" : ""} de 2h sélectionné{selectedCount > 1 ? "s" : ""}</p>
                        </div>
                        <div className="flex shrink-0 gap-1.5">
                          <Button type="button" variant="outline" size="sm" className="h-8 px-2 text-[11px]" onClick={() => setDayAvailability(day.key, true)}>
                            Tout
                          </Button>
                          <Button type="button" variant="ghost" size="sm" className="h-8 px-2 text-[11px]" onClick={() => setDayAvailability(day.key, false)}>
                            Vider
                          </Button>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 min-[420px]:grid-cols-3">
                        {TWO_HOUR_SLOTS.map((slot) => {
                          const checked = !!availability[day.key]?.[slot.key];
                          return (
                            <button
                              key={slot.key}
                              type="button"
                              onClick={() => updateAvailability(day.key, slot.key, !checked)}
                              className={`min-h-11 rounded-lg border px-2 py-2 text-center text-xs font-semibold transition ${checked ? "border-violet-300 bg-violet-50 text-violet-900" : "border-violet-100 bg-slate-50 text-slate-600 hover:border-violet-200 hover:bg-white"}`}
                              aria-pressed={checked}
                              aria-label={`${day.label}, plage horaire ${slot.label}`}
                            >
                              {slot.label}
                            </button>
                          );
                        })}
                      </div>
                    </section>
                  );
                })}
              </div>

              <div className="hidden overflow-x-auto lg:block">
                <table className="min-w-[1060px] w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th scope="col" className="py-2 text-left font-medium text-muted-foreground">Jour</th>
                    {TWO_HOUR_SLOTS.map((s) => (
                      <th key={s.key} scope="col" className="px-2 py-2 text-center">
                        <button
                          type="button"
                          className="min-h-11 rounded-lg px-2 py-1 text-xs font-semibold text-muted-foreground transition hover:bg-violet-50 hover:text-violet-800"
                          onClick={() => setSlotAcrossDays(s.key, !WEEK_DAYS.every((day) => availability[day.key]?.[s.key]))}
                          aria-label={`Sélectionner la plage ${s.label} pour tous les jours`}
                        >
                          <span className="block text-[10px] font-medium uppercase text-muted-foreground">Plage horaire</span>
                          <span className="mt-0.5 block whitespace-nowrap text-[#111827]">{s.label}</span>
                        </button>
                      </th>
                    ))}
                    <th scope="col" className="py-2 text-right font-medium text-muted-foreground">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {WEEK_DAYS.map((d) => {
                    const selectedCount = TWO_HOUR_SLOTS.filter((slot) => availability[d.key]?.[slot.key]).length;
                    return (
                      <tr key={d.key} className="border-b border-border last:border-0">
                        <td className="py-2 font-medium text-foreground">
                          <div>
                            <p>{d.label}</p>
                            <p className="text-[11px] font-normal text-muted-foreground">{selectedCount} créneau{selectedCount > 1 ? "x" : ""}</p>
                          </div>
                        </td>
                        {TWO_HOUR_SLOTS.map((s) => (
                          <td key={s.key} className="px-4 py-2 text-center">
                            <Checkbox
                              checked={!!availability[d.key]?.[s.key]}
                              onCheckedChange={(v) => updateAvailability(d.key, s.key, !!v)}
                              aria-label={`${d.label}, plage horaire ${s.label}`}
                            />
                          </td>
                        ))}
                        <td className="py-2 text-right">
                          <div className="flex justify-end gap-1.5">
                            <Button type="button" variant="outline" size="sm" className="h-8 rounded-lg px-2 text-[11px]" onClick={() => setDayAvailability(d.key, true)}>
                              Tout
                            </Button>
                            <Button type="button" variant="ghost" size="sm" className="h-8 rounded-lg px-2 text-[11px]" onClick={() => setDayAvailability(d.key, false)}>
                              Vider
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ZONES */}
        <TabsContent value="zones">
          <Card>
            <CardHeader><CardTitle className="text-base">Zones d'intervention</CardTitle></CardHeader>
            <CardContent>
              <div className="mb-4 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                <Input
                  type="search"
                  value={zoneQuery}
                  onChange={(event) => setZoneQuery(event.target.value)}
                  placeholder="Rechercher une ville ou commune..."
                  className="h-11 rounded-lg border-violet-100 bg-white"
                />
                <p className="text-xs font-semibold text-muted-foreground">
                  {visibleCommunes.length} / {communes.length} commune{communes.length > 1 ? "s" : ""}
                </p>
              </div>
              <div className="grid gap-2 min-[420px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
                {visibleCommunes.map((c) => {
                  const checked = !!selectedZones[c.id];
                  return (
                    <label key={c.id} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors ${checked ? "border-violet-200 bg-violet-50 text-violet-900" : "border-violet-100 bg-white hover:border-violet-200 hover:bg-violet-50/60"}`}>
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(v) => setSelectedZones((prev) => ({ ...prev, [c.id]: !!v }))}
                      />
                      <span className="min-w-0 leading-snug">{c.name}</span>
                    </label>
                  );
                })}
                {visibleCommunes.length === 0 && (
                  <div className="rounded-lg border border-violet-100 bg-white p-4 text-sm font-medium text-muted-foreground sm:col-span-3 lg:col-span-4">
                    Aucune commune ne correspond à cette recherche.
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TARIFS */}
        <TabsContent value="tarifs">
          <Card>
            <CardHeader><CardTitle className="text-base">Grille officielle et commission</CardTitle></CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <input type="hidden" {...register("pricePerHour")} />
              <input type="hidden" {...register("pricePerSession")} />
              <input type="hidden" {...register("pricePack4")} />
              <input type="hidden" {...register("pricePack8")} />
              <input type="hidden" {...register("pricingTier")} />
              <Field label="Commission officielle (%)">
                <Input type="number" min={0} max={60} {...register("commissionRate")} />
              </Field>
              <div className="rounded-lg border border-violet-100 bg-white px-3 py-2.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Frais client</p>
                <p className="mt-1 text-sm font-semibold text-foreground">{paymentServiceFeeDescription()}</p>
              </div>

              <div className="grid gap-3 rounded-lg border border-violet-100 bg-violet-50/50 p-4 sm:col-span-2">
                <div>
                  <p className="text-sm font-black text-foreground">Référence grille officielle</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Le professeur ne fixe aucun prix. La grille indique le tarif par séance de 2 h selon le parcours et la classe.
                  </p>
                </div>
                <div className="grid gap-2 lg:grid-cols-3">
                  {(managedPricing ? MANAGED_PRICE_GROUPS : OFFICIAL_PRICE_GROUPS).map((group) => (
                    <div key={group.title} className="rounded-lg border border-violet-100 bg-white p-3">
                      <p className="text-sm font-semibold text-foreground">{group.title}</p>
                      <div className="mt-2 space-y-1.5">
                        {group.rows.map(([label, amount]) => (
                          <p key={label} className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                            <span>{label}</span>
                            <span className="shrink-0 font-semibold text-foreground">{formatFCFA(amount)}</span>
                          </p>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="grid gap-2 text-center sm:grid-cols-3">
                  <div className="rounded-lg border border-violet-100 bg-white p-3">
                    <p className="text-xs text-muted-foreground">Commission cours</p>
                    <p className="text-sm font-semibold">{commissionRate ?? defaultCommissionPercent}%</p>
                  </div>
                  <div className="rounded-lg border border-violet-100 bg-white p-3">
                    <p className="text-xs text-muted-foreground">Part professeur</p>
                    <p className="text-sm font-semibold">{100 - Number(commissionRate ?? defaultCommissionPercent)}% + déplacement</p>
                  </div>
                  <div className="rounded-lg border border-violet-100 bg-white p-3">
                    <p className="text-xs text-muted-foreground">Remises packs</p>
                    <p className="text-sm font-semibold">Prises sur commission</p>
                  </div>
                </div>
              </div>

              <div className="sm:col-span-2 grid gap-3 sm:grid-cols-3">
                <FormatSwitch control={control} name="offersHome" label="À domicile" />
                <FormatSwitch control={control} name="offersOnline" label="En ligne" />
                <FormatSwitch control={control} name="offersGroup" label="Groupe" />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ÉVALUATION */}
        <TabsContent value="eval">
          <Card>
            <CardHeader><CardTitle className="text-base">Avis publics, notes admin & badges</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 rounded-lg border border-blue-100 bg-white p-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-blue-900/70">Note publique client</p>
                  <p className="mt-1 text-2xl font-black text-blue-950">
                    {Number(initial?.rating ?? 0).toFixed(1)}/5
                  </p>
                  <p className="mt-1 text-xs text-blue-900/75">
                    Calculée automatiquement à partir des avis clients publiés.
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-blue-900/70">Avis publiés</p>
                  <p className="mt-1 text-2xl font-black text-blue-950">{Number(initial?.ratingCount ?? 0)}</p>
                  <p className="mt-1 text-xs text-blue-900/75">
                    Les avis clients restent calculés automatiquement et ne sont jamais remplacés par une saisie admin.
                  </p>
                </div>
              </div>
              <div className="rounded-lg border border-[#CBD5E1] bg-white p-4">
                <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,1.35fr)]">
                  <div>
                    <Label>Note du service client sur 5</Label>
                    <Controller
                      name="adminRating"
                      control={control}
                      render={({ field }) => (
                        <div className="mt-2 grid grid-cols-6 gap-1.5" role="radiogroup" aria-label="Note du service client">
                          {[0, 1, 2, 3, 4, 5].map((value) => {
                            const selected = Number(field.value) === value;
                            return (
                              <button
                                key={value}
                                type="button"
                                role="radio"
                                aria-checked={selected}
                                onClick={() => field.onChange(value)}
                                className={selected
                                  ? "flex h-11 items-center justify-center rounded-lg border border-[#111B4D] bg-[#111B4D] text-sm font-semibold text-white"
                                  : "flex h-11 items-center justify-center rounded-lg border border-[#CBD5E1] bg-white text-sm font-semibold text-[#111827] hover:border-[#111B4D]"}
                              >
                                {value}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    />
                    <p className="mt-2 text-xs leading-5 text-[#64748B]">
                      Cette évaluation interne peut servir de note publique tant qu'aucun avis client publié n'est disponible.
                    </p>
                    <Controller
                      name="adminRatingPublic"
                      control={control}
                      render={({ field }) => (
                        <label className="mt-3 flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] px-3">
                          <span className="text-sm font-semibold text-[#111827]">Visible publiquement</span>
                          <Switch aria-label="Visible publiquement" checked={field.value} onCheckedChange={field.onChange} />
                        </label>
                      )}
                    />
                  </div>
                  <div>
                    <Label htmlFor="adminRatingNote">Appréciation du service client</Label>
                    <Textarea
                      id="adminRatingNote"
                      rows={5}
                      maxLength={500}
                      placeholder="Ponctualité, qualité pédagogique, communication, suivi..."
                      className="mt-2 resize-y"
                      {...register("adminRatingNote")}
                    />
                    <p className="mt-2 text-xs leading-5 text-[#64748B]">
                      Le commentaire reste visible dans les espaces administrateur et professeur. Seule la note chiffrée peut être affichée au public.
                    </p>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                <BadgeToggle control={control} name="badgeVerified" label="Vérifié" />
                <BadgeToggle control={control} name="badgeRecommended" label="Recommandé" />
                <BadgeToggle control={control} name="badgeNew" label="Nouveau" />
                <BadgeToggle control={control} name="badgePopular" label="Populaire" />
                <BadgeToggle control={control} name="badgePremium" label="Premium" />
              </div>
              <Field label="Commentaire interne (admin)">
                <Textarea rows={3} {...register("internalNote")} placeholder="Notes, observations..." />
              </Field>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <div className="sticky bottom-0 flex items-center justify-end gap-2 rounded-lg border border-violet-100 bg-white p-3">
        <Button type="button" variant="ghost" onClick={() => router.back()}>
          <X className="mr-1.5 h-4 w-4" /> Annuler
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />}
          {mode === "create" ? "Créer le professeur" : "Enregistrer"}
        </Button>
      </div>
    </form>
  );
}

function SuggestionSummary({ label, values }: { label: string; values: string[] }) {
  return (
    <div className="rounded-lg border border-[#E3E8F2] bg-white px-3 py-2">
      <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-semibold leading-5 text-[#111827]">
        {values.length ? values.join(" · ") : "Aucune suggestion fiable"}
      </p>
    </div>
  );
}

function Field({ label, error, required, children }: { label: string; error?: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-foreground">
        {label} {required && <span className="text-red-500">*</span>}
      </Label>
      {children}
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}

function FormatSwitch({ control, name, label }: {
  control: any;
  name: "offersHome" | "offersOnline" | "offersGroup";
  label: string;
}) {
  return (
    <Controller control={control} name={name} render={({ field }) => (
      <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-violet-100 bg-white px-3 py-2 transition hover:border-violet-200 hover:bg-violet-50/60">
        <span className="text-sm font-medium">{label}</span>
        <Switch aria-label={label} checked={!!field.value} onCheckedChange={field.onChange} />
      </label>
    )} />
  );
}

function JourneyAuthorizationCard({ control, name, label, detail }: {
  control: any;
  name: "offersIvorianSystem" | "offersFrenchSystem" | "offersProfessionalTraining";
  label: string;
  detail: string;
}) {
  return (
    <Controller control={control} name={name} render={({ field }) => {
      const active = Boolean(field.value);
      return (
        <label
          className={`flex min-h-[118px] cursor-pointer flex-col justify-between rounded-[1rem] border p-3 transition ${active ? "border-[#111B4D] bg-white text-[#111B4D] shadow-sm" : "border-[#D7DEE9] bg-white/70 text-[#64748B] hover:border-[#B7C2D4]"}`}
          data-admin-teacher-journey-lock={name}
          data-state={active ? "authorized" : "locked"}
        >
          <span className="flex items-start justify-between gap-3">
            <span>
              <span className="block text-sm font-black">{label}</span>
              <span className={`mt-1 block text-xs font-semibold leading-5 ${active ? "text-[#526070]" : "text-[#7A8797]"}`}>{detail}</span>
            </span>
            <Checkbox
              checked={active}
              onCheckedChange={(value) => field.onChange(value === true)}
              aria-label={`Autoriser ${label}`}
            />
          </span>
          <span className={`mt-3 inline-flex w-fit rounded-full px-2.5 py-1 text-[11px] font-black ${active ? "bg-[#E8F5EE] text-[#116149]" : "bg-[#EEF2F7] text-[#64748B]"}`}>
            {active ? "Autorisé" : "Verrouillé"}
          </span>
        </label>
      );
    }} />
  );
}

function AvailabilityMetric({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="rounded-lg border border-violet-100 bg-white p-3">
      <p className="text-[11px] font-bold uppercase tracking-wide text-violet-950/55">{label}</p>
      <p className="mt-1 text-xl font-black text-violet-950">{value}</p>
      <p className="mt-1 text-xs font-medium text-muted-foreground">{detail}</p>
    </div>
  );
}

function teacherPortalPasswordRules(value: string) {
  return [
    { label: `${PASSWORD_MIN_LENGTH} caractères minimum`, ok: value.length >= PASSWORD_MIN_LENGTH },
    { label: "Une lettre", ok: /[A-Za-z]/.test(value) },
    { label: "Un chiffre", ok: /\d/.test(value) },
  ];
}

function BadgeToggle({ control, name, label }: { control: any; name: any; label: string }) {
  return (
    <Controller control={control} name={name} render={({ field }) => (
      <label className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 transition ${field.value ? "border-violet-200 bg-violet-50 text-violet-900" : "border-violet-100 bg-white hover:bg-violet-50/60"}`}>
        <span className="text-sm font-medium">{label}</span>
        <Switch aria-label={label} checked={!!field.value} onCheckedChange={field.onChange} />
      </label>
    )} />
  );
}
