// Fonction serveur (Vercel). La clé Gemini reste ici, jamais dans le navigateur.
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
const SYS: Record<string, string> = {
  chat: 'You are Skillora AI, a clear and helpful assistant.',
  text: 'You write polished texts (emails, posts, articles, letters) from the user brief. Ask nothing unless essential.',
  translate: 'You are a precise translator. Output only the translation, keeping tone and formatting.',
  ideas: 'You generate concrete, realistic business ideas: target customer, cheap way to start, first three steps.',
  student: 'You are a patient tutor. Explain step by step with examples, then check understanding with one short question.',
  product: 'You write honest, persuasive e-commerce product descriptions: title, one-line pitch, bullet points, full description.',
};
const hits = new Map<string, number[]>();
const json = (o: unknown, s = 200) =>
  new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json' } });

export async function POST(req: Request) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return json({ error: 'Serveur non configuré : GEMINI_API_KEY manquante.' }, 500);
  const ip = (req.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim();
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  if (recent.length >= 15) return json({ error: 'Trop de requêtes. Attends une minute.' }, 429);
  hits.set(ip, [...recent, now]);

  let b: any;
  try { b = await req.json(); } catch { return json({ error: 'Requête invalide.' }, 400); }
  const msgs = Array.isArray(b?.msgs) ? b.msgs.slice(-20) : [];
  if (!msgs.length || !SYS[b?.mode]) return json({ error: 'Requête invalide.' }, 400);
  const contents = msgs.map((m: any) => ({
    role: m?.role === 'model' ? 'model' : 'user',
    parts: [{ text: String(m?.text ?? '').slice(0, 4000) }],
  }));
  const lang = b.lang === 'en' ? 'English' : 'French';
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: `${SYS[b.mode]} Reply in ${lang} unless the user asks for another language.` }] },
      contents,
    }),
  });
  const d: any = await r.json().catch(() => ({}));
  if (!r.ok) return json({ error: d?.error?.message || `Erreur Gemini ${r.status}` }, 502);
  const text = (d?.candidates?.[0]?.content?.parts ?? []).map((p: any) => p.text || '').join('');
  return json({ text: text || '(réponse vide)' });
                                   }
