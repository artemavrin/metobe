import { getSpec, specSummary } from "@metobe/core/api-specs";
import {
  catalogCredentials,
  getCatalogItem,
  listCatalogAccess,
} from "@metobe/core/catalog";
import { listUsers } from "@metobe/core/users";
import { notFound } from "next/navigation";
import { z } from "zod";

import { SettingsPageFrame } from "@/components/settings/settings-shell";
import { getSettingsViewer } from "@/lib/settings-access";

import { ServerDetail } from "../server-detail";

const ServerPage = async ({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ oauth?: string }>;
}) => {
  const [{ id }, { oauth }, { user }] = await Promise.all([
    params,
    searchParams,
    getSettingsViewer(),
  ]);
  const item = z.uuid().safeParse(id).success ? await getCatalogItem(id) : null;
  if (!item || !user) {
    notFound();
  }
  const [credentials, picked, users, spec] = await Promise.all([
    catalogCredentials(item),
    listCatalogAccess(item.id),
    listUsers(),
    item.specId ? getSpec(item.specId) : null,
  ]);
  return (
    <SettingsPageFrame>
      <ServerDetail
        credentials={credentials}
        item={item}
        key={item.id}
        oauthFailed={oauth === "failed"}
        picked={picked}
        spec={spec ? specSummary(spec, item.config.specUrl) : null}
        users={users}
      />
    </SettingsPageFrame>
  );
};

export default ServerPage;
