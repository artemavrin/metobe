import { isMailConfigured } from "@metobe/core/mail";
import { connection } from "next/server";

import { isCloud } from "@/lib/cloud";

import { LoginForm } from "./login-form";

const LoginPage = async () => {
  // Mail settings are read per request, not frozen at build time.
  await connection();
  return (
    <LoginForm
      legalNote={await isCloud()}
      mailConfigured={await isMailConfigured()}
    />
  );
};

export default LoginPage;
