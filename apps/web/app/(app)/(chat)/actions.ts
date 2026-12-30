"use server";

import {
  checkCatalogItem,
  getCatalogItem,
  secretOf,
  setCatalogToken,
} from "@metobe/core/catalog";
import {
  deleteChat,
  forkChat,
  getChat,
  renameChat,
  searchChats,
  setChatMemoryOff,
  setChatPinned,
  setChatVisibility,
  setVote,
} from "@metobe/core/chat";
import { compactChat } from "@metobe/core/chat-compact";
import { listChatServers } from "@metobe/core/mcp";
import { setFavoriteModels } from "@metobe/core/model-choices";
import { closeWhatsNew } from "@metobe/core/whats-new";
import { RELEASE_NOTES } from "@metobe/core/whats-new-notes";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getAuth } from "@/lib/auth";
import { isGenerating } from "@/lib/generations";
import { getPrefs } from "@/lib/prefs";

export const signOut = async () => {
  await getAuth().api.signOut({ headers: await headers() });
  redirect("/login");
};

const favoritesSchema = z.array(z.uuid()).max(500);

/** The user's favorite models in their new order (the picker and the palette star, unstar and reorder). */
export const saveFavorites = async (ids: string[]) => {
  const session = await getAuth().api.getSession({ headers: await headers() });
  const parsed = favoritesSchema.safeParse(ids);
  if (!session || !parsed.success) {
    return;
  }
  await setFavoriteModels(session.user.id, parsed.data);
};

export type ConnectResult =
  | { state: "ok" }
  | { state: "signIn"; url: string }
  | { state: "refused" | "error" };

/**
 * A user connects to an MCP server from the chat, with their own credentials: OAuth answers with the provider's page
 * (the user comes back to `returnTo`), a token, a header or a login and password is saved and checked on the spot.
 * Only servers the user may use, and only for a per-user server — a shared one is the admin's to fix.
 */
export const connectServer = async (input: {
  catalogId: string;
  returnTo: string;
  secret?: string;
  username?: string;
}): Promise<ConnectResult> => {
  const session = await getAuth().api.getSession({ headers: await headers() });
  const id = z.uuid().safeParse(input.catalogId);
  if (!session || !id.success) {
    return { state: "error" };
  }
  const userId = session.user.id;
  const servers = await listChatServers(userId);
  const item = servers.some((s) => s.id === id.data)
    ? await getCatalogItem(id.data)
    : null;
  if (!item || item.credentialMode !== "per_user") {
    return { state: "error" };
  }
  // Back to this app's page only, never an address from outside.
  const returnTo = /^\/(?!\/)/u.test(input.returnTo) ? input.returnTo : "/";
  if (item.config.auth !== "oauth" && item.config.auth !== "none") {
    const secret = z.string().trim().min(1).max(4000).safeParse(input.secret);
    if (!secret.success) {
      return { state: "error" };
    }
    // A key in the address outside the API's base: not taken, as a refused one.
    if (secretOf(item, secret.data) === null) {
      return { state: "refused" };
    }
    await setCatalogToken(
      item,
      userId,
      secret.data,
      z.string().trim().max(200).optional().parse(input.username)
    );
  }
  const result = await checkCatalogItem(item, userId, returnTo);
  if (result.health.state === "ok") {
    return { state: "ok" };
  }
  if (result.authorizationUrl) {
    return { state: "signIn", url: result.authorizationUrl };
  }
  return { state: result.health.state === "auth" ? "refused" : "error" };
};

const chatId = z.uuid();
const chatTitle = z.string().trim().min(1).max(200);

const userId = async () => {
  const session = await getAuth().api.getSession({ headers: await headers() });
  return session?.user.id;
};

/** Opens the user's chat to everyone signed in, by its link — to read — or takes it back. */
export const shareChatAction = async (id: string, shared: boolean) => {
  const user = await userId();
  const parsed = chatId.safeParse(id);
  if (!(user && parsed.success)) {
    return { ok: false as const };
  }
  const ok = await setChatVisibility(
    user,
    parsed.data,
    shared ? "team" : "private"
  );
  return { ok };
};

/** A chat shared with the user goes on as their own copy; they land in it. */
export const forkChatAction = async (id: string) => {
  const user = await userId();
  const parsed = chatId.safeParse(id);
  const copy =
    user && parsed.success ? await forkChat(user, parsed.data) : null;
  if (!copy) {
    return { ok: false as const };
  }
  revalidatePath("/", "layout");
  return { id: copy, ok: true as const };
};

/** The user's own name for a chat; the sidebar re-reads the list. */
export const renameChatAction = async (id: string, title: string) => {
  const user = await userId();
  const parsed = {
    id: chatId.safeParse(id),
    title: chatTitle.safeParse(title),
  };
  if (!(user && parsed.id.success && parsed.title.success)) {
    return { ok: false as const };
  }
  await renameChat(user, parsed.id.data, parsed.title.data);
  revalidatePath("/", "layout");
  return { ok: true as const };
};

export const pinChatAction = async (id: string, pinned: boolean) => {
  const user = await userId();
  const parsed = chatId.safeParse(id);
  if (!(user && parsed.success)) {
    return { ok: false as const };
  }
  await setChatPinned(user, parsed.data, pinned);
  revalidatePath("/", "layout");
  return { ok: true as const };
};

/** «Не запоминать этот чат» on, or off again: what the chat gave to the memory before stays. */
export const memoryOffChatAction = async (id: string, off: boolean) => {
  const user = await userId();
  const parsed = chatId.safeParse(id);
  if (!(user && parsed.success)) {
    return { ok: false as const };
  }
  const ok = await setChatMemoryOff(user, parsed.data, off);
  return { ok };
};

export const deleteChatAction = async (id: string) => {
  const user = await userId();
  const parsed = chatId.safeParse(id);
  if (!(user && parsed.success)) {
    return { ok: false as const };
  }
  await deleteChat(user, parsed.data);
  revalidatePath("/", "layout");
  return { ok: true as const };
};

/** «Helpful» (true), «not helpful» (false) or taken back (null) for an answer of the user's chat. */
export const voteAnswer = async (
  chat: string,
  answer: string,
  up: boolean | null
) => {
  const session = await getAuth().api.getSession({ headers: await headers() });
  const parsed = z
    .object({ answer: z.uuid(), chat: z.uuid(), up: z.boolean().nullable() })
    .safeParse({ answer, chat, up });
  if (!session || !parsed.success) {
    return false;
  }
  return await setVote(
    session.user.id,
    parsed.data.chat,
    parsed.data.answer,
    parsed.data.up
  );
};

/** The user's chats holding every word of the query, in the title or in what was said; a piece of text for the latter. */
export const searchChatsAction = async (query: string) => {
  const session = await getAuth().api.getSession({ headers: await headers() });
  const parsed = z.string().trim().min(1).max(200).safeParse(query);
  if (!session || !parsed.success) {
    return [];
  }
  const hits = await searchChats(session.user.id, parsed.data);
  return hits.map((h) => ({
    id: h.id,
    snippet: h.snippet,
    title: h.title,
    updatedAt: h.updatedAt.toISOString(),
  }));
};

/** «Что нового» closed: that version is seen; `off` — «Не показывать после обновлений». Only a version that has notes. */
export const closeWhatsNewAction = async (version: string, off: boolean) => {
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session || !RELEASE_NOTES.some((n) => n.version === version)) {
    return;
  }
  await closeWhatsNew(session.user.id, version, off === true);
};

/**
 * «Сжать чат» (D37): the service model writes the summary of the user's chat, which joins the history as a message;
 * the page adds it to the thread. Not while an answer is being written, nor in a chat that is not the user's.
 */
export const compactChatAction = async (id: string, automaticFor?: string) => {
  const user = await userId();
  const parsed = chatId.safeParse(id);
  if (
    !(
      user &&
      parsed.success &&
      z.uuid().optional().safeParse(automaticFor).success
    )
  ) {
    return { ok: false as const, reason: "failed" as const };
  }
  const chat = await getChat(parsed.data);
  if (chat?.userId !== user) {
    return { ok: false as const, reason: "failed" as const };
  }
  if (isGenerating(parsed.data)) {
    return { ok: false as const, reason: "busy" as const };
  }
  const { locale } = await getPrefs();
  return compactChat({
    automaticFor,
    chatId: parsed.data,
    locale,
    userId: user,
  });
};
