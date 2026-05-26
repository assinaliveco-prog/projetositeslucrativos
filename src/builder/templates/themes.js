// Visual theme tokens per business category.
// All themes share the same component structure; only colors, fonts and accents differ.

export const THEMES = {
  padaria: {
    name: "Padaria",
    brand: "#b45309",
    brandDeep: "#7c2d12",
    ink: "#1f1408",
    accent: "#fbbf24",
    bg: "#fffbeb",
    card: "#fef3c7",
    font: "'Lora','Georgia',serif",
    heroEmoji: "🥐",
    keywords: "bakery,bread,croissant"
  },
  dentista: {
    name: "Dentista",
    brand: "#0891b2",
    brandDeep: "#155e75",
    ink: "#0b1320",
    accent: "#67e8f9",
    bg: "#f0f9ff",
    card: "#e0f2fe",
    font: "'Inter','SF Pro',system-ui,sans-serif",
    heroEmoji: "🦷",
    keywords: "dental clinic,white"
  },
  oficina: {
    name: "Oficina",
    brand: "#ea580c",
    brandDeep: "#9a3412",
    ink: "#1c1917",
    accent: "#fb923c",
    bg: "#fafaf9",
    card: "#f5f5f4",
    font: "'Roboto Condensed','Inter',sans-serif",
    heroEmoji: "🔧",
    keywords: "mechanic,car repair,industrial"
  },
  salao: {
    name: "Salão",
    brand: "#be185d",
    brandDeep: "#831843",
    ink: "#1f1525",
    accent: "#f472b6",
    bg: "#fdf2f8",
    card: "#fce7f3",
    font: "'Playfair Display','Lora',serif",
    heroEmoji: "💇",
    keywords: "beauty salon,hair,elegant"
  },
  restaurante: {
    name: "Restaurante",
    brand: "#15803d",
    brandDeep: "#14532d",
    ink: "#1c1c14",
    accent: "#facc15",
    bg: "#f7fee7",
    card: "#ecfccb",
    font: "'Merriweather','Georgia',serif",
    heroEmoji: "🍽️",
    keywords: "restaurant,food,plating"
  },
  generico: {
    name: "Negócio Local",
    brand: "#0f766e",
    brandDeep: "#134e4a",
    ink: "#0b1320",
    accent: "#5eead4",
    bg: "#f0fdfa",
    card: "#ccfbf1",
    font: "'Inter',system-ui,sans-serif",
    heroEmoji: "🏪",
    keywords: "local business"
  }
};

export function pickTheme(category) {
  const c = String(category || "").toLowerCase().trim();
  if (/padaria|panif/.test(c)) return THEMES.padaria;
  if (/dent|odont|clinic/.test(c)) return THEMES.dentista;
  if (/oficin|mecan|auto/.test(c)) return THEMES.oficina;
  if (/sal[aã]o|beleza|cabel|estét/.test(c)) return THEMES.salao;
  if (/restaurante|pizz|lanch|comid|gastr/.test(c)) return THEMES.restaurante;
  return THEMES.generico;
}
