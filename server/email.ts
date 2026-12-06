/**
 * Optional EmailJS notification on new player join.
 * If EmailJS environment variables are not configured, skips silently without affecting gameplay.
 */

export async function notifyAdminPlayerJoined(params: {
  sessionCode: string;
  username: string;
  totalPlayers: number;
}): Promise<void> {
  const serviceId = process.env.EMAILJS_SERVICE_ID?.trim();
  const templateId = process.env.EMAILJS_TEMPLATE_ID?.trim();
  const publicKey = process.env.EMAILJS_PUBLIC_KEY?.trim();
  const privateKey = process.env.EMAILJS_PRIVATE_KEY?.trim();
  const toEmail = process.env.ADMIN_NOTIFY_EMAIL?.trim();

  if (!serviceId || !templateId || !publicKey || !toEmail) {
    return; // EmailJS is optional; skip cleanly when unconfigured
  }

  try {
    const payload: Record<string, unknown> = {
      service_id: serviceId,
      template_id: templateId,
      user_id: publicKey,
      template_params: {
        to_email: toEmail,
        session_code: params.sessionCode,
        player_name: params.username,
        total_players: params.totalPlayers,
        joined_at: new Date().toLocaleString('ar-EG'),
      },
    };
    if (privateKey) {
      payload.accessToken = privateKey;
    }

    await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    // Non-blocking: never fail a player join if optional email fails
    console.warn('[EmailJS] Optional notification skipped:', err instanceof Error ? err.message : String(err));
  }
}
