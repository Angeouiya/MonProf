import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Compétence",
    short_name: "Compétence",
    description: "Cours particuliers et formations professionnelles à domicile ou en ligne en Côte d’Ivoire.",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FFFFFF",
    theme_color: "#17395E",
    categories: ["education", "productivity"],
    lang: "fr-CI",
    icons: [
      {
        src: "/images/brand/competence-icon-192-safe.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/images/brand/competence-icon-512-safe.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/images/brand/competence-icon-512-maskable.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
