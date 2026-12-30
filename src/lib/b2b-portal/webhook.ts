export async function dispatchWebhook(event: string, payload: Record<string, unknown>) {
  const url = process.env.N8N_WEBHOOK_URL;
  if (!url) return;

  try {
    await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(process.env.N8N_WEBHOOK_SECRET
          ? { 'X-Webhook-Secret': process.env.N8N_WEBHOOK_SECRET }
          : {}),
      },
      body: JSON.stringify({
        event,
        source: 'eduexpress-global',
        timestamp: new Date().toISOString(),
        payload,
      }),
      signal: AbortSignal.timeout(4000),
    });
  } catch {
    // Non-blocking notification hook; never fail user request on webhook timeout
  }
}
