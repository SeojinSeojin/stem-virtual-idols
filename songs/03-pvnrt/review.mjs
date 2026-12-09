const get = (selector) => document.querySelector(selector);
const audio = get("audio");
const stage = get(".stage");
const image = get("#reference");
const status = get("#status");
const frameEndTolerance = 0.005;

async function loadAudio() {
  const response = await fetch("./pvnrt.mp3");
  if (!response.ok) throw new Error("Original audio unavailable");
  // A local static server may not support byte-range requests.
  const objectUrl = URL.createObjectURL(await response.blob());
  audio.src = objectUrl;
  addEventListener("pagehide", ({ persisted }) => {
    if (!persisted) URL.revokeObjectURL(objectUrl);
  });
}

async function loadJson(name) {
  const response = await fetch(name);
  if (!response.ok) throw new Error(`Unable to load ${name}`);
  return response.json();
}

function atTime(items, time) {
  return items.find(({ start_s, end_s }) => start_s <= time && time < end_s);
}

function showShot(shot, story, buttons) {
  stage.dataset.set = shot.environment;
  get("#timing").textContent = `Shot ${shot.id} · ${shot.start_s.toFixed(3)}–${shot.end_s.toFixed(3)} s`;
  get("#shot").textContent = `${shot.featured === "None" ? "Science insert" : shot.featured} · ${story.framing_legend[shot.framing]}`;
  const noteList = get("#notes");
  noteList.replaceChildren();
  const framing = stage.dataset.aspect === "portrait" ? shot.portrait : shot.camera;
  for (const [label, copy] of [
    ["Framing", framing],
    ["Acting", shot.expression],
    ["Duet", shot.interaction],
    ["Action", shot.choreography],
    ["Science", shot.effect],
    ["Next cut", shot.transition],
  ]) {
    const term = document.createElement("dt");
    term.textContent = label;
    const detail = document.createElement("dd");
    detail.textContent = copy;
    noteList.append(term, detail);
  }

  const art = {
    YUL: "yul-beauty.png",
    HAEON: "haeon-beauty.png",
    Both: `duet-${stage.dataset.aspect}.png`,
  };
  image.hidden = !(shot.featured in art);
  image.dataset.featured = shot.featured;
  if (image.hidden) {
    image.removeAttribute("src");
  } else if (image.dataset.art !== art[shot.featured]) {
    image.src = `../../output/03-pvnrt/previews/${art[shot.featured]}`;
    image.dataset.art = art[shot.featured];
  }
  if (image.hidden) delete image.dataset.art;
  for (const [id, button] of buttons) button.setAttribute("aria-current", String(shot.id === id));
}

function showLyric(lyric, equation) {
  const korean = lyric?.screen_ko ?? "";
  const english = lyric?.screen_en ?? "";
  get("#korean").textContent = korean;
  get("#english").textContent = korean === english ? "" : english;
  const sameFormula = equation?.text === korean;
  get(".equation").hidden = !equation;
  get("#formula").textContent = equation && !sameFormula ? equation.text : "";
  get("#conditions").textContent = equation?.conditions ?? "";
}

async function init() {
  const [story, equationCues] = await Promise.all([
    loadJson("./storyboard.json"),
    loadJson("./equation-cues.json"),
  ]);
  const buttons = story.shots.map((shot) => {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = `${shot.id} · ${shot.start_s.toFixed(1)}s`;
    button.setAttribute("aria-label", `Shot ${shot.id} at ${shot.start_s.toFixed(3)} seconds`);
    button.addEventListener("click", () => {
      audio.currentTime = shot.start_s;
      sync();
    });
    item.append(button);
    get("#cuts").append(item);
    return [shot.id, button];
  });

  let previousShot;
  let previousLyric;
  let previousEquation;
  let animationFrame;

  function sync() {
    const end = story.audio.decoded_duration_s;
    const time = Math.min(audio.currentTime, end - frameEndTolerance);
    const shot = atTime(story.shots, time);
    const lyric = atTime(story.lyrics, time);
    const equation = atTime(equationCues, time);
    if (shot !== previousShot) {
      showShot(shot, story, buttons);
      previousShot = shot;
    }
    if (lyric !== previousLyric || equation !== previousEquation) {
      showLyric(lyric, equation);
      previousLyric = lyric;
      previousEquation = equation;
    }
  }

  function tick() {
    sync();
    animationFrame = requestAnimationFrame(tick);
  }

  for (const event of ["timeupdate", "seeked", "loadedmetadata"]) audio.addEventListener(event, sync);
  audio.addEventListener("play", () => {
    cancelAnimationFrame(animationFrame);
    tick();
  });
  for (const event of ["pause", "ended"]) {
    audio.addEventListener(event, () => {
      cancelAnimationFrame(animationFrame);
      sync();
    });
  }
  document.querySelectorAll("input[name=aspect]").forEach((radio) => {
    radio.addEventListener("change", () => {
      stage.dataset.aspect = radio.value;
      previousShot = undefined;
      sync();
    });
  });

  sync();
  get(".review").hidden = false;
  status.hidden = true;
  loadAudio().catch(showAudioError);
}

function showAudioError() {
  status.hidden = false;
  status.textContent = "The original audio could not load. Restore pvnrt.mp3 beside this page to review playback.";
}

audio.addEventListener("error", showAudioError);
image.addEventListener("error", () => { image.hidden = true; });
init().catch(() => {
  status.hidden = false;
  status.textContent = "Serve the repository over HTTP and open /songs/03-pvnrt/review.html to load the storyboard.";
});
