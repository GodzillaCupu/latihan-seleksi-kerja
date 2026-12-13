export function baseUrl(req: Request): string {
  return process.env.MODERATOR_BASE_URL || new URL(req.url).origin;
}
