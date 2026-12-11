import { teacherCatalog } from "./teacher-catalog.mjs";

/**
 * Single source of truth for platform products accepted by M-Pesa.
 * Amounts are validated server-side; never trust prices from the browser.
 */
const fixedProducts = {
  games_12h_pass: { title: "Premium Games Pass", section: "EduGames World", price_kes: 10, entitlement_hours: 12 },
  online_tuition: { title: "Online Tuition Session", section: "Tuition Centre", price_kes: 100, entitlement_hours: 24 },
  premium_quizzes: { title: "Premium Quiz", section: "Learner Centre", price_kes: 20, entitlement_hours: 24 },
  grade7_notes: { title: "Grade 7 Notes Access", section: "Learner Centre", price_kes: 10, entitlement_hours: 12 },
  grade8_notes: { title: "Grade 8 Notes Access", section: "Learner Centre", price_kes: 10, entitlement_hours: 12 },
  grade9_notes: { title: "Grade 9 Notes Access", section: "Learner Centre", price_kes: 30, entitlement_hours: 24 },
  career_guidance_full_package: { title: "Career Guidance Full Package", section: "Career Guidance Centre", price_kes: 30, entitlement_hours: 720 },
  grade10_selection_form: { title: "Grade 10 Selection Form", section: "Learner Centre", price_kes: 30, lifetime: true },
  ksef_project_centre: { title: "KSEF Project Centre", section: "KSEF Project Centre", price_kes: 300, lifetime: true },
  futuretech_academy_monthly: { title: "FutureTech Academy Premium", section: "FutureTech Academy", price_kes: 100, entitlement_hours: 720 },
  digital_school_centre_monthly: { title: "Digital School Centre Monthly", section: "Digital School Centre", price_kes: 500, entitlement_hours: 720 },
  edugames_premium_pass: { title: "EduGames Premium Pass", section: "EduGames World", price_kes: 10, entitlement_hours: 24 },
  mathquest_plus_monthly: { title: "MathQuest+ Monthly", section: "MathQuest+", price_kes: 50, entitlement_hours: 720 }
};

const teacherProducts = Object.values(teacherCatalog).flat().map(item => ({
  product_id: item.product_id,
  title: item.label,
  section: "Teacher Centre",
  price_kes: item.price_kes,
  entitlement_hours: 168
}));

export const platformProducts = [
  ...Object.entries(fixedProducts).map(([product_id, item]) => ({ product_id, ...item })),
  ...teacherProducts
];

export const productCatalog = Object.fromEntries(
  platformProducts.map(item => [item.product_id, item.price_kes])
);

export const entitlementHours = Object.fromEntries(
  platformProducts.filter(item => Number.isFinite(item.entitlement_hours))
    .map(item => [item.product_id, item.entitlement_hours])
);

export const lifetimeProductIds = new Set(
  platformProducts.filter(item => item.lifetime).map(item => item.product_id)
);
