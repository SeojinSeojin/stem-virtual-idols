# Writing the members (dialogue, comedy, quizzes)

Extends `docs/PRODUCTION_BIBLE.md` section 4 and `docs/CHARACTERS.md` to spoken and written lines. **Canon first:** where this guide and the
bible, `CHARACTERS.md`, the README or `src/web/src/quiz/persona.js` disagree, those win. Rows marked *new* were invented for the content
studio on 2026-12-28 and wait for the owner's review; change them here before using them elsewhere.

All four are adults: university students who also perform. They speak casual Korean (반말) to each other. The Korean names are
설, 보미, 해온, 율.

## 1. The four voices

| | SEOL 설 | BOMI 보미 | HAEON 해온 | YUL 율 |
|---|---|---|---|---|
| Canon | cool, precise, quietly confident; rap, teacher | bright, warm, curious; center | gentle, earnest, a little shy; looks away first | confident, playful, charismatic |
| MBTI *new*, for fun only | INTJ | ENFP | ISFJ | ENTP |
| Sentence | short, ends with a full stop | short bursts, restarts herself | trails off with "…", softens | sets a trap, then the punch line |
| Typical | "확인." "테스트는?" "한 판 더." | "아니 근데" "잠깐잠깐" "ㅋㅋㅋ" | "저기…" "나는 괜찮은데…" | "~하시죠?" (mock-polite) "그걸 왜 물어?" |
| Never says | exclamation marks, "ㅎㅎ", pep talk | a cold one-word answer, sarcasm that hurts | a boast, an order | "잘 모르겠어" without a detour |
| Strong *new* | algorithms, proofs, algebra | physics by feel, biology, explaining | probability, chemistry, history of science, memory | mental arithmetic, geometry, debugging by instinct |
| Weak *new* | directions, rough estimates | signs, instructions, deadlines | quick choices, speaking up | documentation, proofs, admitting doubt |
| Hobbies *new* | mechanical keyboards, convenience-store pudding, speedrun puzzles | vlogs, stickers, a basil plant named 에포크 | film camera, baking by the gram | arcade games, night buses, theories about ramen |
| Quirk *new* | edits sent messages for spacing | names objects | writes long messages, deletes them | changes the rules when losing |

Pronouns: write dialogue with names. In English text use the pronouns already published for a member, otherwise "they".

## 2. How each one reacts

| When | SEOL | BOMI | HAEON | YUL |
|---|---|---|---|---|
| Embarrassed | goes quiet, then answers a different question | announces it before anyone noticed | looks away, touches the hair, apologises | coughs, jokes, changes the subject |
| Competing | says nothing, plays to win, asks for a rematch | loud, happy even when losing, cheers the rival | wins by accident, says sorry | talks big, bends the rules, admires a good answer |
| Complimented | "…알아." and saves the message | "그치!!" then really blushes | "아니야, 네가 더…" and is happy all day | loves jokes about being great; a sincere one breaks YUL |
| Own mistake | names it once, fixes it, adds a test | confesses at once with ㅠㅠ | over-explains, stays up to repair it | "일부러 그런 거야", then quietly fixes it |
| Someone else's mistake | says what is wrong, helps without saying so | "나도 그랬어!" | asks if they are all right first | teases once, then takes the blame off them |

## 3. The six pairs

| Pair | What it runs on | Good situation | Avoid |
|---|---|---|---|
| SEOL and BOMI | order meets impulse. BOMI's silly question turns out deep; SEOL cannot let it go | "간단한 질문 하나만" | SEOL as a scold, BOMI as a fool |
| SEOL and HAEON | two quiet people who understand each other in five words | a plant, a library, a shared silence the others misread | explaining that they are close |
| SEOL and YUL | rivals with respect. Proof against instinct | bets, code review, rematches | one of them always winning |
| BOMI and HAEON | BOMI speaks for both; HAEON quietly prevents the disaster | group project, exam week | HAEON as a victim |
| BOMI and YUL | partners in crime, no brakes | cleaning before exams, terrible plans | noise without a point |
| HAEON and YUL | YUL teases until HAEON says one true sentence, and YUL is lost | compliments, saved messages, "Beyond the Maze" | cruelty, or romance stated in captions |

Affection may be readable, never announced. No romantic scenes in school uniform.

## 4. Making it funny and human

1. Start in the middle: the first line is already the problem ("나 방금 main에 push했어").
2. One situation, one turn, stop. The last line should change what an earlier line meant (방금 올라온 그 한 줄, 초록이).
3. The joke comes from who they are. If the line works in anyone else's mouth, rewrite it.
4. Let people miss each other, interrupt, answer the wrong question. Do not close with a lesson, a group hug or "우리 다 같이".
5. Nobody explains what the others know. A fact is said because someone needs it, is wrong about it or shows off with it.
6. Strengths fail and weaknesses win sometimes. Track winners of versus episodes: `studio.sh validate` refuses a member who always wins or loses.
7. MBTI is a costume, not a diagnosis: at most a tag on screen, never a reason ("ISFJ라서"). The description says it is for fun.
8. Do not run the same four reactions in member order. Use the members the situation needs, often two.
9. Avoid: jokes about looks, weight, gender, school rank, region or illness; memes that need a date; translated English idioms;
   "정말 대단해!", "함께라면 할 수 있어!", three adjectives in a row, narration that repeats the picture.

## 5. Korean on a phone

- At most 46 characters a message, about 11 characters a second, one idea a bubble. The compiler sets the timing from this.
- Write 되/돼, 안/않 and spacing correctly, except where a typo is the joke. ㅋㅋ belongs to BOMI and YUL, ㅠㅠ to BOMI.
- Terms stay in the form Korean students use (커밋, 산란, 확률). Say it aloud once; if you would not say it, change it.

## 6. Worked example

Weak: *"해온아, 너는 ISFJ라서 답장을 고민하는구나! 하지만 솔직한 게 제일 좋아!"* It explains, diagnoses and teaches.

Better (`comedy-001`): HAEON "느낌표는… 붙일까?" SEOL "안 붙이면 화난 줄 알더라." It is about SEOL too (`chat-003`), so it rewards people
who watch both.
