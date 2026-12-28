/**
 * Picks the Resend key, sender and recipient for an email reminder.
 * Built-in email uses the server's key and only ever mails the signed-in user.
 * Custom email uses the user's own key, so they choose the sender and recipient.
 */
export function resolveEmail(input: {
  accountEmail: string;
  custom?: boolean;
  ownKey?: string;
  fromEmail?: string;
  toEmail?: string;
  serverKey?: string;
  serverFrom?: string;
}): { apiKey: string; from: string; to: string } {
  if (input.custom) {
    const apiKey = input.ownKey?.trim();
    if (!apiKey) throw new Error("Add your Resend API key");
    return {
      apiKey,
      from: input.fromEmail?.trim() || "onboarding@resend.dev",
      to: input.toEmail?.trim() || input.accountEmail,
    };
  }

  const apiKey = input.serverKey?.trim();
  if (!apiKey) throw new Error("Email is not set up on this server");
  return {
    apiKey,
    from: input.serverFrom?.trim() || "Flipdue <reminders@mail.flipdue.xyz>",
    to: input.accountEmail,
  };
}
