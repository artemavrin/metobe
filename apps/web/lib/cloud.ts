import "server-only";
import { connection } from "next/server";

/**
 * The cloud on metobe.ru. There ООО «КАМИН» is the operator of personal data; on-prem it is the client organization,
 * so the cloud's policy and consent must not show there. Until the installation's license carries its scheme
 * (ARCHITECTURE §20.1, §21.3), the cloud is the install with the landing behind it: only the cloud sets SITE_ORIGIN
 * (LANDING-PLAN §2). Read per request, never at build time: one image serves both.
 */
export const isCloud = async () => {
  await connection();
  return Boolean(process.env.SITE_ORIGIN?.trim());
};
