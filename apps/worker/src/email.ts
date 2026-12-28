/** Email reminders use the server's Resend key and only ever go to the signed-in user's own address. */
export function resolveEmail(input: {
  accountEmail: string;
  serverKey?: string;
  serverFrom?: string;
}): { apiKey: string; from: string; to: string } {
  const apiKey = input.serverKey?.trim();
  if (!apiKey) throw new Error("Email is not set up on this server");
  return {
    apiKey,
    from: input.serverFrom?.trim() || "Flipdue <reminders@mail.flipdue.xyz>",
    to: input.accountEmail,
  };
}
