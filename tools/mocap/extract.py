"""Video -> MediaPipe landmarks (body, both hands, face), cached in resumable chunks.

The body model runs on the full frame. Hands and face are far too small for their detectors in a full-body dance shot,
so each frame is cropped around the wrists / head found by the body model and those models run on the enlarged crops.
"""
import hashlib, json, os, time
from pathlib import Path
import cv2
import numpy as np
from rig import ROOT

MODELS = json.loads((Path(__file__).parent / 'models.json').read_text())
MODEL_DIR = ROOT / '.cache' / 'mocap' / 'models'
VERSION = 7        # bump when the extraction output changes (part of the cache key)
CHUNK = 120        # frames per cache file; an interrupted job loses at most this much work


def sha256(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()


def model(name):
    m = MODELS[name]
    p = MODEL_DIR / (name + Path(m['url']).suffix)
    if not p.exists():
        import urllib.request
        MODEL_DIR.mkdir(parents=True, exist_ok=True)
        tmp = p.with_suffix('.part')
        urllib.request.urlretrieve(m['url'], tmp)
        tmp.rename(p)
    if sha256(p) != m['sha256']:
        raise SystemExit(f'{p}: checksum mismatch, delete the file and retry')
    return str(p)


class Landmarkers:
    def __init__(self, device, body):
        import mediapipe as mp
        from mediapipe.tasks import python as P
        from mediapipe.tasks.python import vision as V
        self.mp, self.gpu = mp, device == 'gpu'
        D = P.BaseOptions.Delegate.GPU if self.gpu else P.BaseOptions.Delegate.CPU
        B = lambda n: P.BaseOptions(model_asset_path=model(n), delegate=D)
        self.pose = V.PoseLandmarker.create_from_options(V.PoseLandmarkerOptions(
            base_options=B(body), running_mode=V.RunningMode.VIDEO, min_pose_detection_confidence=0.5, min_tracking_confidence=0.5))
        self.hand = V.HandLandmarker.create_from_options(V.HandLandmarkerOptions(
            base_options=B('hand_landmarker'), running_mode=V.RunningMode.IMAGE, num_hands=2, min_hand_detection_confidence=0.4))
        self.face = V.FaceLandmarker.create_from_options(V.FaceLandmarkerOptions(
            base_options=B('face_landmarker'), running_mode=V.RunningMode.IMAGE, output_face_blendshapes=True, output_facial_transformation_matrixes=True))

    def image(self, bgr):
        if self.gpu:
            return self.mp.Image(image_format=self.mp.ImageFormat.SRGBA, data=cv2.cvtColor(bgr, cv2.COLOR_BGR2RGBA))
        return self.mp.Image(image_format=self.mp.ImageFormat.SRGB, data=cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB))

    def close(self):
        for m in (self.pose, self.hand, self.face):
            m.close()


def crop(img, c, half, size=384):
    """square crop around c (px), padded at the borders, resized to size x size"""
    half = max(16.0, half)
    M = np.array([[size / (2 * half), 0, size / 2 - c[0] * size / (2 * half)], [0, size / (2 * half), size / 2 - c[1] * size / (2 * half)]])
    return cv2.warpAffine(img, M, (size, size), flags=cv2.INTER_LINEAR if half < size / 2 else cv2.INTER_AREA)


def hand_side_ok(label, s):
    """The Tasks hand model names the real hand in an unmirrored video (measured: 88 of 88 on jumping jacks, both wrists far apart).
    A hand with the other label is the other hand, or a depth-mirrored fit whose palm faces the wrong way: never use it."""
    return label == ('Left' if s == 0 else 'Right')


def blank(n):
    f = lambda *s: np.full((n, *s), np.nan, np.float32)
    return dict(time=f(), img=f(33, 3), world=f(33, 3), vis=np.zeros((n, 33), np.float32), hand=f(2, 21, 3), hand_score=np.zeros((n, 2), np.float32),
                face_mat=f(4, 4), face_ok=np.zeros(n, np.float32), cam=np.zeros((n, 5), np.float32), blend=np.zeros((n, 52), np.float32))


def one(lm, bgr, ts, out, k, names):
    H, W = bgr.shape[:2]
    q = lm.pose.detect_for_video(lm.image(bgr), ts)
    if not q.pose_landmarks:
        return
    P = q.pose_landmarks[0]
    img = np.array([[p.x * W, p.y * H, p.z * W] for p in P])
    out['img'][k] = img
    out['world'][k] = [[p.x, p.y, p.z] for p in q.pose_world_landmarks[0]]
    vis = np.array([min(p.visibility, p.presence) for p in P])
    vis[(img[:, 0] < 0) | (img[:, 0] > W) | (img[:, 1] < 0) | (img[:, 1] > H)] *= 0.2   # extrapolated outside the frame
    out['vis'][k] = vis
    hands_face(lm, bgr, img, vis, out, k, names)


def hands_face(lm, bgr, img, vis, out, k, names):
    size = max(np.linalg.norm(img[11, :2] - img[23, :2]), np.linalg.norm(img[12, :2] - img[24, :2]), np.linalg.norm(img[11, :2] - img[12, :2]), 20)
    for s, (e, w, kn) in enumerate(((13, 15, 19), (14, 16, 20))):
        if vis[w] < 0.3:
            continue
        c = img[w, :2] + 0.35 * (img[w, :2] - img[e, :2]) * min(1, 0.5 * size / max(1, np.linalg.norm(img[w, :2] - img[e, :2])))
        half = 0.42 * size
        r = lm.hand.detect(lm.image(crop(bgr, c, half)))
        best = None
        for h, hw, hd in zip(r.hand_landmarks, r.hand_world_landmarks, r.handedness):
            p = c + (np.array([h[0].x, h[0].y]) - 0.5) * 2 * half
            d = np.linalg.norm(p - img[w, :2]) / size
            if not hand_side_ok(hd[0].category_name, s):
                continue
            sc = hd[0].score * max(0.0, 1 - d / 0.45)
            if best is None or sc > best[0]:
                best = (sc, hw)
        if best and best[0] > 0.2:
            out['hand'][k, s] = [[p.x, p.y, p.z] for p in best[1]]
            out['hand_score'][k, s] = best[0]
    c = img[[0, 7, 8], :2].mean(0)
    r = lm.face.detect(lm.image(crop(bgr, c, 0.5 * size)))
    if r.face_landmarks:
        out['face_mat'][k] = r.facial_transformation_matrixes[0]
        out['face_ok'][k] = 1
        d = {b.category_name: b.score for b in r.face_blendshapes[0]}
        if not names:
            names.extend(sorted(d))
        out['blend'][k] = [d.get(n, 0) for n in names]


class CameraCheck:
    """The solver assumes one fixed camera. Tracks background corners (person masked out) between frames and flags hard cuts.
    Per frame: [dx, dy (fraction of image width), log zoom, cut flag, checked flag].
    Checked needs background texture in at least three quarters of the frame; otherwise a moving shadow could pass for a pan."""

    def __init__(self):
        self.prev = None

    def __call__(self, bgr, img):
        k = 480 / bgr.shape[1]
        g = cv2.cvtColor(cv2.resize(bgr, None, fx=k, fy=k, interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY)
        hist = cv2.calcHist([g], [0], None, [32], [0, 256]).ravel() / g.size
        mask = np.full_like(g, 255)
        for q in (img if np.ndim(img) == 3 else [img]):        # one person's landmarks, or a list of people
            if not np.isfinite(q[0, 0]):
                continue
            p = q[:, :2] * k
            m = 0.12 * (p[:, 1].max() - p[:, 1].min()) + 6
            x0, y0, x1, y1 = [int(v) for v in (*(p.min(0) - m), *(p.max(0) + m))]
            mask[max(0, y0):max(0, y1), max(0, x0):max(0, x1)] = 0
        out = np.zeros(5, np.float32)
        if self.prev is not None:
            g0, h0, pts = self.prev
            diff = float(np.abs(g.astype(np.int16) - g0).mean())
            ok = False
            if pts is not None and len(pts) >= 12:
                q, st, _ = cv2.calcOpticalFlowPyrLK(g0, g, pts, None, winSize=(21, 21), maxLevel=3)
                st = st.ravel() == 1
                quad = {(x > g.shape[1] / 2, y > g.shape[0] / 2) for x, y in pts[st].reshape(-1, 2)}
                if len(quad) < 3:
                    ok = True
                elif st.sum() >= 12 and np.median(np.linalg.norm(q[st] - pts[st], axis=-1)) < 0.3:
                    ok = True
                    out[4] = 1         # most of the background stands still: whatever moves is not the camera
                elif st.sum() >= 12:
                    A, inl = cv2.estimateAffinePartial2D(pts[st], q[st], ransacReprojThreshold=1.0)
                    if A is not None and inl.mean() > 0.5:
                        ok = True
                        out[4] = 1
                        c = np.array([g.shape[1] / 2, g.shape[0] / 2, 1])
                        d = A @ c - c[:2]
                        out[:3] = [d[0] / 480, d[1] / 480, np.log(max(1e-6, np.hypot(A[0, 0], A[1, 0])))]
            out[3] = float((not ok and diff > 18) or np.abs(hist - h0).sum() > 0.7)
            if out[3]:
                out[:3] = 0
        self.prev = (g, hist, cv2.goodFeaturesToTrack(g, 150, 0.01, 8, mask=mask))
        return out


def probe(video):
    c = cv2.VideoCapture(str(video))
    if not c.isOpened():
        raise SystemExit(f'cannot read video {video}')
    i = dict(width=int(c.get(3)), height=int(c.get(4)), fps=float(c.get(cv2.CAP_PROP_FPS)))
    c.release()
    return i


def extract(video, work, start=0.0, end=None, device='cpu', body='pose_landmarker_heavy', stop_after=None, log=print):
    """returns (data dict, info). Chunks are written atomically; finished chunks are never recomputed."""
    info = probe(video)
    src = sha256(video)
    key = hashlib.sha256(json.dumps([src, start, end, body, MODELS[body]['sha256'], VERSION]).encode()).hexdigest()[:12]
    d = Path(work) / f'landmarks-{key}'      # device is not in the key: CPU and GPU landmarks are interchangeable inputs
    d.mkdir(parents=True, exist_ok=True)
    fps = info['fps']
    n0 = int(round(start * fps))
    cap = cv2.VideoCapture(str(video))
    total = None
    names, k, t_model, ran = [], 0, 0.0, 0
    lm, camera = None, CameraCheck()
    done = d / 'done.json'
    if not done.exists():
        for _ in range(n0):
            cap.grab()
        while True:
            f = d / f'chunk-{k:05d}.npz'
            n_max = CHUNK if end is None else min(CHUNK, int(round(end * fps)) - n0 - k * CHUNK)
            if n_max <= 0:
                break
            if f.exists():
                got = len(np.load(f)['time'])
                for _ in range(got):
                    cap.grab()
                k += 1
                if got < CHUNK:
                    break
                continue
            if lm is None:
                lm = Landmarkers(device, body)
                log(f'extract: {Path(video).name} on {device}, starting at chunk {k}')
                if k:   # resuming: the tracker needs a few frames of history, which only affects its smoothing state
                    log('extract: resumed from cache')
            out, i = blank(n_max), 0
            t0 = time.time()
            while i < n_max:
                ok, im = cap.read()
                if not ok:
                    break
                fr = n0 + k * CHUNK + i
                out['time'][i] = i / fps + k * CHUNK / fps
                one(lm, im, int(fr * 1000 / fps), out, i, names)
                out['cam'][i] = camera(im, out['img'][i])
                i += 1
            t_model += time.time() - t0
            ran += i
            if i == 0:
                break
            tmp = f.with_suffix('.tmp.npz')
            np.savez_compressed(tmp, **{a: b[:i] for a, b in out.items()}, names=np.array(names))
            os.replace(tmp, f)
            k += 1
            log(f'extract: chunk {k} done ({i} frames, {i / max(1e-6, time.time() - t0):.1f} fps)')
            if stop_after and k >= stop_after:
                raise KeyboardInterrupt('stopped after requested chunk (interruption test)')
            if i < n_max:
                break
        if lm:
            lm.close()
        done.write_text(json.dumps(dict(device=device, seconds=round(t_model, 2), frames=ran)))
    cap.release()
    parts = [np.load(f) for f in sorted(d.glob('chunk-*[0-9].npz'))]
    if not parts:
        raise SystemExit('no frames decoded')
    data = {a: np.concatenate([p[a] for p in parts]) for a in parts[0].files if a != 'names'}
    nm = [p['names'] for p in parts if len(p['names'])]
    data['names'] = nm[0] if nm else np.array([])
    st = json.loads(done.read_text())
    info.update(sha256=src, file=Path(video).name, start=start, frames=len(data['time']), body_model=body, extract_device=st['device'],
                extract_seconds=st['seconds'], extract_frames=st['frames'], cache=str(d))
    return data, info
