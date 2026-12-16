/**
 * Lightweight transactional email sender using the Resend HTTP API.
 * Gracefully skips sending when RESEND_API_KEY is not configured.
 */
export async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  html: string;
}): Promise<{ sent: boolean; reason?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || "SUPA School <noreply@resend.dev>";

  if (!apiKey) {
    return { sent: false, reason: "RESEND_API_KEY not configured" };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: params.subject,
        html: params.html,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error("Resend email error:", errText);
      return { sent: false, reason: errText };
    }

    return { sent: true };
  } catch (error) {
    console.error("sendTransactionalEmail error:", error);
    return { sent: false, reason: "Network error" };
  }
}
