export const MANAGED_CLASSES = [
  "6e",
  "5e",
  "4e",
  "3e",
  "Seconde",
  "Première",
  "Terminale",
] as const;
export const MANAGED_PROFESSIONAL_CLASS = "Professionnel";
export const MANAGED_PROFESSIONAL_SESSION_PRICE = 25_000;
export const MANAGED_LEVEL_INCREMENT = 2_500;

function schoolPrices(sixthGrade: number) {
  return MANAGED_CLASSES.map((_, index) => sixthGrade + MANAGED_LEVEL_INCREMENT * index);
}

export const MANAGED_SESSION_PRICES = {
  ivoirien: schoolPrices(10_000),
  francais: schoolPrices(15_000),
};

export const MANAGED_MONTHLY_PRICES = {
  ivoirien: MANAGED_SESSION_PRICES.ivoirien.map((price) => price * 4),
  francais: MANAGED_SESSION_PRICES.francais.map((price) => price * 4),
};

export const MANAGED_PRICE_GROUPS = [
  ...(["ivoirien", "francais"] as const).map((journey) => ({
    title: journey === "ivoirien" ? "Système ivoirien" : "Système français",
    rows: MANAGED_CLASSES.map((level, index) => [level, MANAGED_SESSION_PRICES[journey][index]] as const),
  })),
  {
    title: MANAGED_PROFESSIONAL_CLASS,
    rows: [["Toute compétence", MANAGED_PROFESSIONAL_SESSION_PRICE] as const],
  },
];

export function managedPriceLabel(journey: keyof typeof MANAGED_SESSION_PRICES | "professionnel") {
  return journey === "professionnel"
    ? `${MANAGED_PROFESSIONAL_SESSION_PRICE.toLocaleString("fr-FR")} F CFA`
    : `Dès ${MANAGED_SESSION_PRICES[journey][0].toLocaleString("fr-FR")} F CFA`;
}
