"use server";

import { headers } from "next/headers";

import { CONTACT_EMAIL } from "@/content/site";
import { deliverLead } from "@/lib/deliver";
import { formatLead, parseLead, parseUtm } from "@/lib/lead";
import type { LeadState } from "@/lib/lead";

export const submitLead = async (
  _previous: LeadState,
  form: FormData
): Promise<LeadState> => {
  // A field no person sees: a bot fills it. It gets the same «accepted», so it learns nothing.
  if (String(form.get("website") ?? "") !== "") {
    return { status: "ok" };
  }
  const parsed = parseLead(form);
  if (!parsed.ok) {
    return { fieldErrors: parsed.errors, status: "error" };
  }
  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") ?? "metobe.ru";
  const text = formatLead(parsed.lead, {
    at: new Date(),
    page: `https://${host}/`,
    utm: parseUtm(String(form.get("utm") ?? "")),
  });
  if (await deliverLead(text)) {
    return { status: "ok" };
  }
  return {
    contact: process.env.SITE_SALES_EMAIL ?? CONTACT_EMAIL,
    message: "Не получилось отправить заявку.",
    status: "error",
  };
};
