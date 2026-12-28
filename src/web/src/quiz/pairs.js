// Paired reactions: short two-person scenes. Each beat is [seconds, role, preset, options]. Roles are filled by the
// episode ("a", "b"). Beats never share a start time: a reaction follows a visible cause by at least ~0.25 s.
export const PAIRS = {
  concentrate: { dur: 4, beats: [[0, 'a', 'thinking'], [0.55, 'b', 'curious'], [2.6, 'b', 'thinking']] },
  one_gets_it_first: { dur: 5, beats: [[0, 'b', 'confused'], [0.7, 'a', 'eureka'], [1.9, 'b', 'looking_at_partner', { variant: 'glance', k: 1 }], [3.2, 'a', 'confident', { k: 0.8 }], [3.75, 'b', 'confused']] },
  confident_wrong: { dur: 5, beats: [[0, 'a', 'confident'], [0.9, 'b', 'uncertain'], [2.5, 'b', 'looking_at_partner', { variant: 'amused' }], [3.6, 'a', 'teasing']] },
  amused_look: { dur: 3, beats: [[0, 'b', 'looking_at_partner', { variant: 'amused' }], [1.3, 'a', 'embarrassed']] },
  both_celebrate: { dur: 3.5, beats: [[0, 'a', 'celebrate'], [0.35, 'b', 'celebrate']] },
  caught_watching: { dur: 4.5, beats: [[0, 'b', 'looking_at_partner', { variant: 'warm' }], [1.2, 'a', 'looking_at_partner', { variant: 'glance' }], [2.25, 'a', 'embarrassed'], [3.0, 'b', 'teasing', { k: 0.8 }]] },
  wrong_and_right: { dur: 4.5, beats: [[0, 'a', 'wrong_answer'], [0.45, 'b', 'celebrate', { k: 0.85 }], [2.3, 'b', 'looking_at_partner', { variant: 'amused' }], [2.75, 'a', 'embarrassed']] },
  explain_to: { dur: 6, beats: [[0, 'a', 'explaining'], [0.4, 'b', 'looking_at_question'], [3.2, 'b', 'impressed']] },
};
