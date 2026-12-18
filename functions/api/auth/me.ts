import { json, type Handler } from "../../lib";

export const onRequestGet: Handler = async (context) => {
  const user = context.data.user!;
  return json({ user });
};