// Which character stills exist. Each pose is one approved reaction preset, held at time t (docs/STUDIO.md, "Sprites").
// tags: words an episode may use instead of the pose name; the asset lookup (studio/lib/assets.mjs) resolves them.
export const POSES = {
  neutral: { r: 'looking_at_camera', v: 0, t: 1.0, gaze: 'camera', tags: ['calm', 'listening', 'default'] },
  smile: { r: 'looking_at_camera', v: 1, t: 1.0, gaze: 'camera', tags: ['happy', 'friendly', 'greeting', 'warm'] },
  curious: { r: 'curious', v: 0, t: 1.3, tags: ['interested', 'question', 'wondering'] },
  thinking: { r: 'thinking', v: 0, t: 1.2, tags: ['pondering', 'solving', 'considering'] },
  deep: { r: 'deep_thinking', v: 1, t: 1.0, tags: ['deep_thinking', 'struggling', 'concentrating', 'headache'] },
  confused: { r: 'confused', v: 0, by: { yul: 'tilt' }, t: 1.0, gaze: 'camera', tags: ['puzzled', 'lost', 'what'] },
  eureka: { r: 'eureka', v: 1, t: 1.0, tags: ['idea', 'realised', 'aha', 'got_it'] },
  confident: { r: 'confident', v: 0, t: 0.9, gaze: 'camera', tags: ['sure', 'proud', 'smug'] },
  unsure: { r: 'uncertain', v: 0, t: 1.0, gaze: 'aside', tags: ['uncertain', 'hesitating', 'nervous', 'awkward'] },
  shocked: { r: 'wrong_answer', v: 0, t: 0.55, gaze: 'camera', tags: ['surprised', 'startled', 'panic', 'frozen'] },
  down: { r: 'wrong_answer', v: 1, t: 1.8, gaze: 'down', tags: ['wrong_answer', 'sad', 'defeated', 'disappointed', 'tired'] },
  shy: { r: 'embarrassed', v: 0, t: 1.0, gaze: 'aside', tags: ['embarrassed', 'flustered', 'blushing'] },
  impressed: { r: 'impressed', v: 0, t: 1.2, gaze: 'camera', tags: ['admiring', 'approving', 'nodding'] },
  teasing: { r: 'teasing', v: 0, t: 1.0, gaze: 'camera', tags: ['playful', 'mischievous', 'joking', 'laughing'] },
  celebrate: { r: 'celebrate', v: 0, t: 0.45, gaze: 'camera', tags: ['celebrating', 'joy', 'win', 'excited', 'cheering'] },
  explain: { r: 'explaining', v: 0, t: 0.9, gaze: 'camera', tags: ['explaining', 'teaching', 'pointing', 'telling'] },
  cool: { r: 'waiting', v: 1, t: 1.5, gaze: 'camera', tags: ['waiting', 'unbothered', 'bored', 'silent'] },
};
const ALL = Object.keys(POSES);
export const WARDROBE = {
  academy: { seol: 'v2_academy_a', bomi: 'v2_academy_b', haeon: 'v2_academy_a', yul: 'v2_academy_b' },
  street: { seol: 'v2_street_a', bomi: 'v2_street_b', haeon: 'v2_street_a', yul: 'v2_street_a' },
  soft: { seol: 'v2_soft_a', bomi: 'v2_soft_a', haeon: 'v2_soft_a', yul: 'v2_soft_a' },
};
export const SETS = { academy: ALL, street: ALL, soft: ['neutral', 'smile', 'thinking', 'confused', 'confident', 'unsure', 'shocked', 'down', 'shy', 'teasing', 'cool', 'curious'] };
// bust: head to hip, always cut above a skirt's hem (Q1). face: close-up for cut-ins and profile pictures (only the poses that read well close)
export const VIEWS = { bust: { eyeAt: 0.31, metresWide: 0.84 }, face: { eyeAt: 0.5, metresWide: 0.44 } };
export const FACES = ['neutral', 'smile', 'shocked', 'deep', 'teasing', 'shy', 'down', 'confident', 'unsure'];
// big enough that a full-height picture in a 2160x3840 master is not enlarged
export const SIZE = [2880, 3600];
// everyday clothes for chats and comedy: one wardrobe entry per member
const CASUAL = { seol: 'academy', bomi: 'street', haeon: 'street', yul: 'academy' }; export const wear = (outfit, who) => (outfit === 'casual' ? CASUAL[who] : outfit);
// semantic lookup: a pose name or any of its tags -> pose name
const TAG = {}; for (const [p, P] of Object.entries(POSES)) for (const t of [p, ...P.tags]) TAG[t] ??= p;
export const poseOf = (tag, outfit = 'academy') => { const p = TAG[tag]; if (!p) throw new Error(`no character picture for "${tag}"; known: ${Object.keys(TAG).join(', ')}`); return (SETS[outfit] || ALL).includes(p) ? p : { deep: 'thinking', eureka: 'curious', impressed: 'smile', celebrate: 'smile', explain: 'neutral' }[p] || 'neutral'; };
