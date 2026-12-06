export type Lang = 'fr' | 'en';
export type Plan = 'free' | 'premium';
export type Msg = { role: 'user' | 'model'; text: string };
export type Conv = { id: string; mode: string; title: string; msgs: Msg[]; at: number };
export type User = { email: string; plan: Plan };
export const LIMITS: Record<Plan, number> = { free: 15, premium: 200 };

// --- Stockage. V1 : localStorage. Pour Firebase, réécris `store` avec la même interface. ---
type Rec = { salt: string; h: string; plan: Plan };
const K = 'skillora:';
function get<T>(k: string, d: T): T { try { const v = localStorage.getItem(K + k); return v ? JSON.parse(v) : d; } catch { return d; } }
function set(k: string, v: unknown) { localStorage.setItem(K + k, JSON.stringify(v)); }
const day = () => new Date().toISOString().slice(0, 10);
async function hash(p: string, salt: string) {
  const e = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', e.encode(p), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: e.encode(salt), iterations: 100000, hash: 'SHA-256' }, key, 256);
  return [...new Uint8Array(bits)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
export const store = {
  current(): User | null {
    const e = get<string | null>('me', null);
    const r = e ? get<Record<string, Rec>>('users', {})[e] : null;
    return e && r ? { email: e, plan: r.plan } : null;
  },
  async signUp(email: string, pw: string): Promise<User> {
    email = email.trim().toLowerCase();
    const us = get<Record<string, Rec>>('users', {});
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('email');
    if (pw.length < 8) throw new Error('pw');
    if (us[email]) throw new Error('exists');
    const salt = crypto.randomUUID();
    us[email] = { salt, h: await hash(pw, salt), plan: 'free' };
    set('users', us); set('me', email);
    return { email, plan: 'free' };
  },
  async signIn(email: string, pw: string): Promise<User> {
    email = email.trim().toLowerCase();
    const r = get<Record<string, Rec>>('users', {})[email];
    if (!r || (await hash(pw, r.salt)) !== r.h) throw new Error('bad');
    set('me', email);
    return { email, plan: r.plan };
  },
  signOut() { localStorage.removeItem(K + 'me'); },
  setPlan(u: User, plan: Plan) { const us = get<Record<string, Rec>>('users', {}); us[u.email].plan = plan; set('users', us); },
  list(u: User): Conv[] { return get<Conv[]>('c:' + u.email, []).sort((a, b) => b.at - a.at); },
  save(u: User, c: Conv) { set('c:' + u.email, [c, ...get<Conv[]>('c:' + u.email, []).filter((x) => x.id !== c.id)]); },
  remove(u: User, id: string) { set('c:' + u.email, get<Conv[]>('c:' + u.email, []).filter((x) => x.id !== id)); },
  used(u: User): number { return get<number>(`u:${u.email}:${day()}`, 0); },
  bump(u: User) { set(`u:${u.email}:${day()}`, store.used(u) + 1); },
};

// --- Appel au serveur (/api/chat) ---
export async function ask(mode: string, msgs: Msg[], lang: Lang): Promise<string> {
  const r = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode, msgs: msgs.slice(-20), lang }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `Erreur ${r.status}`);
  return d.text as string;
}

// --- Textes FR / EN ---
export const T = {
  fr: {
    tag: 'Transforme tes idées en possibilités.', email: 'E-mail', pw: 'Mot de passe (8 caractères min.)',
    in: 'Se connecter', up: 'Créer un compte', toIn: 'Déjà un compte ? Se connecter', toUp: 'Pas de compte ? Créer un compte',
    out: 'Déconnexion', chat: 'Discuter', hist: 'Historique', dash: 'Tableau de bord', newc: 'Nouvelle conversation',
    ph: 'Écris ton message…', send: 'Envoyer', busy: 'Skillora réfléchit…', empty: 'Aucune conversation. Lance-en une dans Discuter.',
    del: 'Supprimer', limit: 'Limite quotidienne atteinte. Reviens demain ou passe en Premium (démo).', used: 'Messages envoyés aujourd’hui',
    convs: 'Conversations', plan: 'Offre', free: 'Free', premium: 'Premium',
    demo: 'Premium est une démo : aucun paiement, seule la limite quotidienne change sur cet appareil.',
    toPrem: 'Passer en Premium (démo)', toFree: 'Revenir à Free', target: 'Traduire vers',
    local: 'Comptes et historique sont enregistrés sur cet appareil uniquement.',
    modes: { chat: 'Assistant', text: 'Textes', translate: 'Traduction', ideas: 'Idées business', student: 'Étudiant', product: 'Fiches produit' },
    hint: {
      chat: 'Pose une question ou demande de l’aide.', text: 'Décris le texte voulu : sujet, ton, longueur.',
      translate: 'Colle le texte à traduire et choisis la langue.', ideas: 'Donne ton budget, ta ville et tes centres d’intérêt.',
      student: 'Indique la matière et ton niveau, puis ta question.', product: 'Décris le produit, son prix et ses clients.',
    },
    err: { email: 'Adresse e-mail invalide.', pw: 'Mot de passe trop court (8 caractères minimum).', exists: 'Ce compte existe déjà. Connecte-toi.', bad: 'E-mail ou mot de passe incorrect.', net: 'Une erreur est survenue. Réessaie.' },
  },
  en: {
    tag: 'Turn your ideas into possibilities.', email: 'Email', pw: 'Password (8 characters min.)',
    in: 'Sign in', up: 'Create account', toIn: 'Have an account? Sign in', toUp: 'No account? Create one',
    out: 'Sign out', chat: 'Chat', hist: 'History', dash: 'Dashboard', newc: 'New conversation',
    ph: 'Write your message…', send: 'Send', busy: 'Skillora is thinking…', empty: 'No conversations yet. Start one in Chat.',
    del: 'Delete', limit: 'Daily limit reached. Come back tomorrow or switch to Premium (demo).', used: 'Messages sent today',
    convs: 'Conversations', plan: 'Plan', free: 'Free', premium: 'Premium',
    demo: 'Premium is a demo: no payment, it only raises the daily limit on this device.',
    toPrem: 'Switch to Premium (demo)', toFree: 'Back to Free', target: 'Translate into',
    local: 'Accounts and history are stored on this device only.',
    modes: { chat: 'Assistant', text: 'Writing', translate: 'Translate', ideas: 'Business ideas', student: 'Student', product: 'Product copy' },
    hint: {
      chat: 'Ask a question or ask for help.', text: 'Describe the text you need: topic, tone, length.',
      translate: 'Paste the text to translate and pick a language.', ideas: 'Share your budget, city and interests.',
      student: 'Tell me the subject and your level, then your question.', product: 'Describe the product, its price and its customers.',
    },
    err: { email: 'Invalid email address.', pw: 'Password too short (8 characters minimum).', exists: 'This account already exists. Sign in.', bad: 'Wrong email or password.', net: 'Something went wrong. Try again.' },
  },
};
