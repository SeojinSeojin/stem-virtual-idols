# BEYOND THE MAZE: direction (Reinforcement Learning remake)

Variant `00-reinforcementlearning-beyond-the-maze`, HAEON and YUL only. It is a new production beside the earlier Reinforcement Learning videos; `songs/00-reinforcementlearning` and its releases are untouched.

## Story
HAEON (curious, brave) explores a moonlit marble labyrinth. YUL (confident, playful) keeps it. HAEON knows one route that pays +3. He tries a door that turns out to be a dead end, comes back, pays a token at the gate and walks the long way to the sanctuary, where YUL puts the +10 in his hand. In a separate episode YUL is the agent and HAEON rewards YUL. Roles never swap inside one transition.

## Single source of truth
`songs/<id>/maze.json` holds cells, corridors, doors, states, actions, rewards, gamma = 0.9 and epsilon = 0.2. The renderer builds the walls from it, the storyboard takes its waypoints from it, `mazemath.js` computes every number on screen, and `tests/maze` checks all three. Never type a number into an overlay.

| Quantity | Value |
|---|---|
| Rewards from S0 | A +3 (terminal) · B −1, 0, +10 · C 0 (dead end, terminal) |
| Returns | G(A) = 3 · G(B) = −1 + 0.9·0 + 0.81·10 = 7.1 |
| V* | S0 7.1 · S1 9 · S2 10 |
| Q*(S0, ·) | A 3 · B 7.1 · C 0 |
| Bellman at S0, B | −1 + 0.9 × 9 = 7.1 |

The −1 is the reward of the transition S0 → S1. The token is its physical picture, charged once, from HAEON's starting inventory.

## Shots
44 shots on the beat grid per orientation. Landscape (`shots`) and portrait (`shotsPortrait`) are framed separately over one performance. The generator `src/storyboard/rl_beyond_the_maze.py` has one block per RL section.

| Section | Time (s) | Lyric | Picture |
|---|---|---|---|
| RL-01 | 0–3.26 | Explore, explore, 아는 길을 벗어나 | HAEON's face; YUL has noticed, from the terrace; the known corridor and the unknown door |
| RL-02 | 3.26–6.92 | Exploit만 하면 더 큰 reward는 못 찾아 | +3 from YUL's hand; YUL sings the line; the far golden light |
| RL-03 | 6.92–10.22 | Trial and error, 틀려도 다시 | dead end, palm on the wall, turning back |
| RL-04 | 10.22–13.46 | 강화학습, 리턴을 끝까지 키워 | duet on the terrace |
| RL-05 | 13.46–15.52 | state, action | HAEON looks, then chooses |
| RL-06 | 15.52–17.16 | reward와 다음 state | second +3 handoff, next state lights up |
| RL-07 | 17.16–19.19 | policy | YUL's episode begins |
| RL-08 | 19.19–20.86 | 리턴을 최대로 | two routes compared, 3 and 7.1 |
| RL-09 | 20.86–23.29 | 감마는 할인율 | 10, 9, 8.1 shrinking with distance |
| RL-10, 11 | 23.29–26.56 | 가치 함수 / 큐 | matched overhead camera: V on the state, Q on each arrow |
| RL-12 | 26.56–29.82 | 벨만 방정식 | the token is paid; the equation |
| RL-13 | 29.82–33.09 | 엡실론만큼은 랜덤으로 | YUL, 80 / 20 |
| RL-14 | 33.09–35.92 | 늦게 오는 reward | the long corridor |
| RL-15 | 35.92–39.22 | 지금의 손해가 내일의 return | the empty palm; the golden door opens and YUL is behind it |
| RL-16 | 39.22–42.89 | Explore, explore, 두려워도 다시 | HAEON at the dead end; YUL walks on in YUL's own episode and HAEON hands over the +10; maze from above |
| RL-17 | 42.89–44.96 | 강화학습, 리턴을 끝까지 키워 | YUL hands HAEON the +10 in the sanctuary |
| RL-18 | 44.96–47.54 | (outro) | close-ups, title |

`storyboard.json` has the exact cuts.

Solo framing: HAEON 12.3 s, YUL 8.2 s, both or the maze 27.0 s. HAEON leads because HAEON is the main explorer.

## Reusable pieces
- **Handoff** (`interact.js`, `ownership.js`): a contact states giver, taker, prop and transfer time. Both hands are solved onto the object in world space; ownership is a function of time, so seeking and chunked rendering agree. `solveGrip` closes each finger until it touches the crystal and stops there.
- **Walking** (`gait.js`): planted feet along a path, a pure function of time.
- **Maze set** (`props_maze.js`): built from `maze.json`; walls and pilasters between the camera and the subjects are cut away.
- **Strict camera** (`strictCam` in the storyboard): the camera is computed after the performers are placed. Hair springs are settled on each cut.
- **Load-time recolour** (`recolor.js`, `recolor` in `cast.json`): approved VRM files are not modified.

## Wardrobe
HAEON `v2_soft_a` recoloured to an ivory coat with navy trousers (Moonlight Explorer). YUL `v2_soft_b`, unchanged (Golden Keeper). The recolour needs owner approval.
