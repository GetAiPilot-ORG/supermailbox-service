const toTitle = (value: string) =>
  value
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

export const LIKEITOUT_TEMPLATE_KEYS = new Set([
  "account_verification_mx8tkn77",
  "untitled_email_template_mx8uefrw",
  "untitled_email_template_mx8ub214",
  "likeitout",
  "magiclink_likeitout",
  "invite_likeitout",
]);

export function normalizeProductCode(value?: string | null): string | null {
  if (!value) return null;
  const normalized = value.trim().toLowerCase();
  if (!normalized) return null;
  if (normalized === "socialpilot" || normalized === "quickpost") return "socialpilot";
  if (normalized === "likeitout" || normalized === "like_it_out" || normalized === "like it out") return "likeitout";
  if (normalized === "gap_whatsapp" || normalized === "gap whatsapp" || normalized === "whatsapp") return "gap_whatsapp";
  if (normalized === "getaipilot" || normalized.includes("getaipilot")) return "getaipilot";
  return value.trim();
}

export function resolveProductFromTemplate(templateKey?: string | null): string {
  const tk = String(templateKey || "").trim().toLowerCase();
  if (!tk) return "socialpilot";
  if (tk.includes("whatsapp") || tk.includes("wap_") || tk === "broadcast_success") {
    return "gap_whatsapp";
  }
  if (tk.includes("likeitout") || tk.includes("like_it_out") || LIKEITOUT_TEMPLATE_KEYS.has(tk)) {
    return "likeitout";
  }
  if (
    tk.includes("getaipilot") ||
    tk.includes("review") ||
    tk.includes("waitlist") ||
    tk.includes("newsletter") ||
    tk.includes("password_reset") ||
    tk.includes("verification") ||
    tk.includes("auth_email")
  ) {
    return "getaipilot";
  }
  return "socialpilot";
}

export function resolveProductDisplayName(productCode?: string | null): string {
  const code = normalizeProductCode(productCode);
  if (!code) return "GetAiPilot Core Platform";
  if (code === "likeitout") return "LikeItOut";
  if (code === "socialpilot") return "SocialPilot";
  if (code === "gap_whatsapp") return "GAP WhatsApp";
  if (code === "getaipilot") return "GetAiPilot Core Platform";
  return toTitle(code);
}

export function resolveSenderName(productCode?: string | null, explicitFromName?: string | null): string {
  if (explicitFromName && explicitFromName.trim()) {
    return explicitFromName.trim();
  }
  const code = normalizeProductCode(productCode);
  if (!code) return "GetAiPilot Team";
  if (code === "likeitout") return "LikeItOut";
  if (code === "socialpilot") return "SocialPilot Team";
  if (code === "gap_whatsapp") return "GAP WhatsApp Team";
  if (code === "getaipilot") return "GetAiPilot Team";
  return `${toTitle(code)} Team`;
}
