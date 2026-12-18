import { json, type Handler } from "../../lib";

export const onRequestGet: Handler = async (context) => {
  const row = await context.env.DB.prepare("SELECT COUNT(*) AS total FROM users").first<{
    total: number;
  }>();
  return json({ needsSetup: (row?.total ?? 0) === 0 });
};