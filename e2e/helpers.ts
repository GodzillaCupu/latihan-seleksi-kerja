import { tandatangani } from "./jwt";
import type { BrowserContext, Page } from "@playwright/test";
import { MOD_USER, SESSION_SECRET } from "./constants";

/** Cookie sesi moderator yang sah (ditandatangani dengan SESSION_SECRET server e2e). */
export async function loginModerator(context: BrowserContext, port = 3101, login = MOD_USER) {
  const token = tandatangani(login, SESSION_SECRET);
  await context.addCookies([{ name: "lsk_mod", value: token, url: `http://localhost:${port}` }]);
}

/** Terima semua dialog (confirm/alert) dan kumpulkan pesannya. */
export function terimaDialog(page: Page, terima = true, teksPrompt = ""): string[] {
  const pesan: string[] = [];
  page.on("dialog", (d) => { pesan.push(d.message()); void (terima ? d.accept(d.type() === "prompt" ? teksPrompt : undefined) : d.dismiss()); });
  return pesan;
}

export const HURUF = "ABCDE";
