import { API_SPEC_MAX_BYTES } from "@metobe/contracts/api-specs";
import { SpecError } from "@metobe/core/api-spec";
import { importSpec, specSummary } from "@metobe/core/api-specs";

import { getSettingsViewer } from "@/lib/settings-access";

// POST /api/catalog/specs: an API's OpenAPI description as a file (ARCH §17.8), admins only — taken (or found: the
// same content is one) and summed up for the form. A route, not a server action: a description may be up to 10 MB,
// past an action's body limit.

export const POST = async (request: Request) => {
  const { admin, user } = await getSettingsViewer();
  if (!user) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!admin) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) {
    return Response.json({ error: "parse", ok: false }, { status: 400 });
  }
  if (file.size > API_SPEC_MAX_BYTES) {
    return Response.json({ error: "too_big", ok: false }, { status: 413 });
  }
  try {
    const spec = await importSpec(await file.text(), user.id);
    return Response.json({ ok: true, spec: specSummary(spec), specUrl: null });
  } catch (error) {
    if (error instanceof SpecError) {
      return Response.json({ error: error.code, ok: false }, { status: 422 });
    }
    throw error;
  }
};
