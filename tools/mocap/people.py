"""Several people in one video: stabilise the picture, find everybody, keep identities through crossings, one pose per person.

prepare():  work clip -> background-stabilised clip + person boxes per frame (parallel segments)
identify(): boxes -> one box track per dancer, by outfit colours and motion together (offline, both directions)
landmarks(): pose candidates from each dancer's crop, given to at most one dancer, then hands and face -> one data dict per dancer
"""
import hashlib, json, os, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import cv2
import numpy as np
from scipy.optimize import linear_sum_assignment
import extract as X

VERSION = 1
JOBS = max(1, min(12, (os.cpu_count() or 4) * 3 // 4))


def work_clip(video, work, start, end):
    """frame-exact constant-rate copy of the span (seeking in long-GOP or AV1 files is slow and not exact in OpenCV)"""
    key = hashlib.sha256(json.dumps([X.sha256(video), start, end, VERSION]).encode()).hexdigest()[:12]
    d = Path(work) / f'group-{key}'
    d.mkdir(parents=True, exist_ok=True)
    f = d / 'clip.mp4'
    if not f.exists():
        tmp = d / 'clip.part.mp4'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(start), '-t', str(end - start), '-i', str(video), '-an', '-vf', 'scale=-2:min(ih\\,2160)',
                        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '12', '-g', '15', '-pix_fmt', 'yuv420p', str(tmp)], check=True)
        tmp.rename(f)
    return d, f


def frames(f, a, b):
    c = cv2.VideoCapture(str(f))
    c.set(cv2.CAP_PROP_POS_FRAMES, a)
    for i in range(a, b):
        ok, im = c.read()
        if not ok:
            break
        yield i, im
    c.release()


def spans(n, jobs=JOBS):
    e = [round(n * i / jobs) for i in range(jobs + 1)]
    return [(a, b) for a, b in zip(e, e[1:]) if b > a]


def _detect(job):
    f, a, b = job
    from mediapipe.tasks import python as P
    from mediapipe.tasks.python import vision as V
    import mediapipe as mp
    det = V.ObjectDetector.create_from_options(V.ObjectDetectorOptions(base_options=P.BaseOptions(model_asset_path=X.model('person_detector')), score_threshold=0.15,
                                                                      category_allowlist=['person'], max_results=25))
    out = []
    for i, im in frames(f, a, b):
        r = det.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(im, cv2.COLOR_BGR2RGB)))
        out.append((i, [[d.bounding_box.origin_x, d.bounding_box.origin_y, d.bounding_box.origin_x + d.bounding_box.width, d.bounding_box.origin_y + d.bounding_box.height, d.categories[0].score] for d in r.detections]))
    det.close()
    return out


def _background(shape, boxes, k):
    m = np.full(shape, 255, np.uint8)
    for x0, y0, x1, y1, s in boxes:
        p = 0.08 * (y1 - y0)
        m[int(max(0, (y0 - p) * k)):int(max(0, (y1 + p) * k)), int(max(0, (x0 - p) * k)):int(max(0, (x1 + p) * k))] = 0
    return m


def _align(job):
    """similarity (c, s, x, y) from every frame of one second to its first frame. Background corners are followed with optical
    flow frame by frame (foliage defeats descriptor matching); points that end up on a person or fail the way back are dropped."""
    f, r, last, boxes = job
    k = 960 / cv2.VideoCapture(str(f)).get(3)
    lk = dict(winSize=(21, 21), maxLevel=3, criteria=(cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 30, 0.01))
    out, g0, p0, p = [], None, None, None
    for i, im in frames(f, r, last + 1):
        g = cv2.cvtColor(cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY)
        m = _background(g.shape, boxes[i], k)
        if g0 is None:
            p0 = p = cv2.goodFeaturesToTrack(g, 900, 0.005, 9, mask=m)
            if p is None:
                return [(j, r, None, 0) for j in range(r + 1, last + 1)]
        else:
            q, st, _ = cv2.calcOpticalFlowPyrLK(g0, g, p, None, **lk)
            z, sb, _ = cv2.calcOpticalFlowPyrLK(g, g0, q, None, **lk)
            u = np.clip(q[:, 0].astype(int), 0, [g.shape[1] - 1, g.shape[0] - 1])
            ok = (st.ravel() == 1) & (sb.ravel() == 1) & (np.linalg.norm(z - p, axis=-1).ravel() < 0.5) & (m[u[:, 1], u[:, 0]] > 0)
            p0, p = p0[ok], q[ok]
            A, n = None, 0
            if len(p) >= 20:
                A, inl = cv2.estimateAffinePartial2D(p / k, p0 / k, ransacReprojThreshold=2 / k, maxIters=4000, confidence=0.999)
                n = int(inl.sum()) if A is not None else 0
            if n < 15:
                return out + [(j, r, None, 0) for j in range(i, last + 1)]
            out.append((i, r, [A[0, 0], A[1, 0], A[0, 2], A[1, 2]], n))
        g0 = g
    return out


def compose(a, b):
    """similarity b after a"""
    c, s = b[0] * a[0] - b[1] * a[1], b[1] * a[0] + b[0] * a[1]
    return [c, s, b[0] * a[2] - b[1] * a[3] + b[2], b[1] * a[2] + b[0] * a[3] + b[3]]


def camera_path(ex, f, boxes, fps):
    """every frame -> its keyframe (one per second) -> neighbouring keyframes -> the middle keyframe, the reference"""
    n, step = len(boxes), max(5, int(round(fps)))
    keys = list(range(0, n, step))
    jobs = [(f, r, min(n - 1, r + step), boxes) for r in keys if r < n - 1]
    al = {(i, r): (A, m) for q in ex.map(_align, jobs) for i, r, A, m in q}
    mid = keys[len(keys) // 2]
    to = {mid: [1.0, 0.0, 0.0, 0.0]}
    for r in [k for k in keys if k > mid]:
        A = al[(r, r - step)][0]
        if A is None:
            raise SystemExit(f'the background cannot be followed around {r / fps:.1f} s of the span: a hidden cut? Solve each shot separately')
        to[r] = compose(A, to[r - step])
    for r in [k for k in reversed(keys) if k < mid]:
        A = al[(r + step, r)][0]
        if A is None:
            raise SystemExit(f'the background cannot be followed around {r / fps:.1f} s of the span: a hidden cut? Solve each shot separately')
        z = A[0] ** 2 + A[1] ** 2
        inv = [A[0] / z, -A[1] / z, -(A[0] * A[2] + A[1] * A[3]) / z, (A[1] * A[2] - A[0] * A[3]) / z]
        to[r] = compose(inv, to[r + step])
    M, inl = np.full((n, 4), np.nan), []
    for i in range(n):
        r = i // step * step
        A, m = ([1, 0, 0, 0], 99) if i == r else al[(i, r)]
        inl.append(m)
        if A is not None:
            M[i] = compose(A, to[r])
    return M, np.array(inl), mid


def _warp(job):
    f, a, b, S, fps, out = job
    p = None
    for i, im in frames(f, a, b):
        h, w = im.shape[:2]
        if p is None:
            p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{w}x{h}', '-r', str(fps), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast',
                                  '-crf', '12', '-g', '15', '-pix_fmt', 'yuv420p', str(out)], stdin=subprocess.PIPE)
        c, s, x, y = S[i]
        p.stdin.write(cv2.warpAffine(im, np.array([[c, -s, x], [s, c, y]]), (w, h), flags=cv2.INTER_LINEAR).tobytes())
    p.stdin.close()
    if p.wait():
        raise RuntimeError('encoding the stabilised clip failed')
    return str(out)


def prepare(video, work, start, end, stabilise=True, log=print):
    d, f = work_clip(video, work, start, end)
    info = X.probe(f)
    done = d / f'prepared{int(stabilise)}.npz'
    if done.exists():
        z = np.load(done, allow_pickle=False)
        return d, (d / 'stable.mp4' if stabilise else f), json.loads(str(z['boxes'])), json.loads(str(z['stats'])), info
    n = int(cv2.VideoCapture(str(f)).get(cv2.CAP_PROP_FRAME_COUNT))
    with ProcessPoolExecutor(JOBS) as ex:
        dj = d / 'detections.json'
        if not dj.exists():
            dj.write_text(json.dumps(dict(x for r in ex.map(_detect, [(f, a, b) for a, b in spans(n)]) for x in r)))
        det = {int(k): v for k, v in json.loads(dj.read_text()).items()}
        n = len(det)
        boxes, stats, use = [det[i] for i in range(n)], dict(stabilised=False), f
        log(f'people: {n} frames, median {np.median([sum(q[4] > .3 for q in b) for b in boxes]):.0f} detections')
        if stabilise:
            M, inl, ref = camera_path(ex, f, boxes, info['fps'])
            ok = np.isfinite(M[:, 0])
            if ok.mean() < 0.9:
                raise SystemExit(f'the background could be matched in only {100 * ok.mean():.0f} % of the frames: use a shorter span')
            t = np.arange(n)
            M = np.stack([np.interp(t, t[ok], M[ok, j]) for j in range(4)], 1)
            from mathx import smooth
            r = np.abs(M - smooth(M, ok * 1.0, info['fps'], 4))               # single bad matches
            good = ok & (r[:, 2:].max(1) < 6) & (r[:, :2].max(1) < 0.01)
            M = smooth(M, good * 1.0, info['fps'], 6)
            z = np.hypot(M[:, 0], M[:, 1])
            stats = dict(stabilised=True, reference_frame=ref, bad_matches=int((~good).sum()), median_inliers=int(np.median(inl)),
                         removed_shift_pct=round(100 * float(np.linalg.norm(np.ptp(M[:, 2:], 0))) / info['width'], 1), removed_zoom_pct=round(100 * float(z.max() / z.min() - 1), 1))
            log('stabilise:', stats)
            segs = list(ex.map(_warp, [(f, a, b, M, info['fps'], d / f'.st{j}.mp4') for j, (a, b) in enumerate(spans(n))]))
            (d / '.st.txt').write_text(''.join(f"file '{Path(q).name}'\n" for q in segs))
            use = d / 'stable.mp4'
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', str(d / '.st.txt'), '-c', 'copy', str(use)], check=True)
            for q in segs:
                os.unlink(q)
            for i, bs in enumerate(boxes):
                c, s, x, y = M[i]
                for q in bs:
                    cx, cy, hw, hh = (q[0] + q[2]) / 2, (q[1] + q[3]) / 2, (q[2] - q[0]) / 2 * z[i], (q[3] - q[1]) / 2 * z[i]
                    cx, cy = c * cx - s * cy + x, s * cx + c * cy + y
                    q[:4] = [cx - hw, cy - hh, cx + hw, cy + hh]
    np.savez(done, boxes=json.dumps(boxes), stats=json.dumps(stats))
    return d, use, boxes, stats, info


# ---------------------------------------------------------------- identities
def colours(im, b):
    """outfit descriptor: Lab/hue histograms of the chest band and the leg band of a person box (centre columns only)"""
    x0, y0, x1, y1 = b[:4]
    w, h = x1 - x0, y1 - y0
    o = []
    for u, v, c in ((0.16, 0.42, 0.25), (0.45, 0.62, 0.25), (0.62, 0.95, 0.35)):
        q = im[int(max(0, y0 + u * h)):int(max(1, y0 + v * h)), int(max(0, x0 + w * (0.5 - c))):int(max(1, x0 + w * (0.5 + c)))]
        if q.size < 60:
            o.append(np.zeros(8 * 6 * 6))
            continue
        q = cv2.cvtColor(cv2.resize(q, (24, 32), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2LAB).reshape(-1, 3).astype(int)
        i = np.clip(q[:, 0] // 32, 0, 7) * 36 + np.clip((q[:, 1] - 98) // 10, 0, 5) * 6 + np.clip((q[:, 2] - 98) // 10, 0, 5)
        o.append(np.bincount(i, minlength=288) / len(q))
    return np.sqrt(np.concatenate(o) / 3)


def _colours(job):
    f, a, b, boxes = job
    return [(i, [colours(im, q) for q in boxes[i]]) for i, im in frames(f, a, b)]


def iou(a, b):
    x = max(0, min(a[2], b[2]) - max(a[0], b[0])) * max(0, min(a[3], b[3]) - max(a[1], b[1]))
    return x / max(1e-6, (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - x)


def keep_people(boxes, H, min_h=0.45):
    """drop passers-by (much smaller than the dancers) and double detections"""
    tall = np.median([q[3] - q[1] for b in boxes for q in b if q[4] > 0.5] or [H * .5])
    out = []
    for b in boxes:
        k = []
        for q in sorted(b, key=lambda q: -q[4]):
            if q[3] - q[1] > min_h * tall and all(iou(q, r) < 0.7 for r in k):
                k.append(q)
        out.append(k)
    return out


def identify(f, boxes, K, fps, H, log=print):
    """K box tracks. Outfit prototypes come from the frames that show K separate people; every frame is then assigned with
    colours + motion, forwards and backwards. Where the two directions disagree the frame is left undecided, not guessed."""
    n = len(boxes)
    boxes = keep_people(boxes, H)
    with ProcessPoolExecutor(JOBS) as ex:
        col = dict(x for r in ex.map(_colours, [(f, a, b, boxes) for a, b in spans(n)]) for x in r)
    clean = [i for i in range(n) if len(boxes[i]) >= K and max([iou(p, q) for a, p in enumerate(boxes[i][:K]) for q in boxes[i][:a]] or [0]) < 0.03]
    if len(clean) < 0.2 * fps:
        raise SystemExit(f'no moment shows {K} separate people: check --people or the span')
    proto = np.stack(col[clean[len(clean) // 2]][:K])
    dist = lambda P, c: np.sqrt(np.maximum(0, 1 - np.stack(c) @ P.T / np.maximum(np.linalg.norm(P, axis=1), 1e-9)))
    for _ in range(12):
        acc = [[] for _ in range(K)]
        for i in clean:
            r, c = linear_sum_assignment(dist(proto, col[i][:K]))
            for a, b in zip(r, c):
                acc[b].append(col[i][a])
        proto = np.stack([np.mean(a, 0) for a in acc])
    sep = min([float(dist(proto[a:a + 1], [proto[b] / max(np.linalg.norm(proto[b]), 1e-9)])[0, 0]) for a in range(K) for b in range(K) if a != b] or [1])

    def run(order):
        last, vel, seen, out = [None] * K, np.zeros((K, 2)), [10 ** 6] * K, {}
        for i in order:
            bs = boxes[i]
            out[i] = [-1] * K
            if bs:
                D = dist(proto, col[i])
                C = np.full((len(bs), K), 9.0)
                for a, q in enumerate(bs):
                    cover = max([iou(q, r) for r in bs if r is not q] or [0])
                    for k in range(K):
                        m = 0.5
                        if last[k] is not None:
                            c0 = np.array([(last[k][0] + last[k][2]) / 2, (last[k][1] + last[k][3]) / 2]) + vel[k] * min(seen[k], 6)
                            m = np.linalg.norm(np.array([(q[0] + q[2]) / 2, (q[1] + q[3]) / 2]) - c0) / (0.35 * (q[3] - q[1])) / (1 + 0.15 * seen[k])
                        C[a, k] = 1.6 * D[a, k] * (1 - 0.5 * min(1, 3 * cover)) + 0.5 * min(m, 3)
                for a, k in zip(*linear_sum_assignment(C)):
                    if C[a, k] < 1.9:
                        out[i][k] = a
            for k in range(K):
                a = out[i][k]
                if a < 0:
                    seen[k] += 1
                    continue
                q = bs[a]
                if last[k] is not None and seen[k] < 4:
                    v = np.array([(q[0] + q[2] - last[k][0] - last[k][2]) / 2, (q[1] + q[3] - last[k][1] - last[k][3]) / 2]) / (seen[k] + 1)
                    vel[k] = 0.7 * vel[k] + 0.3 * v
                else:
                    vel[k] = 0
                last[k], seen[k] = q, 0
        return out
    fw, bw = run(range(n)), run(range(n - 1, -1, -1))
    T = np.full((K, n, 4), np.nan)
    dis = 0
    for i in range(n):
        for k in range(K):
            if fw[i][k] == bw[i][k] >= 0:
                T[k, i] = boxes[i][fw[i][k]][:4]
            elif fw[i][k] >= 0 and bw[i][k] >= 0:
                dis += 1
    st = dict(people=K, clean_frames=len(clean), outfit_separation=round(sep, 2), undecided_pct=[round(100 * float(np.isnan(T[k, :, 0]).mean()), 1) for k in range(K)], direction_disagreements=dis)
    log('identities:', st)
    return T, st, proto


def fill(T, fps):
    from mathx import smooth
    o = np.empty_like(T)
    for k in range(len(T)):
        ok, t = np.isfinite(T[k, :, 0]), np.arange(T.shape[1])
        c = np.stack([(T[k, :, 0] + T[k, :, 2]) / 2, (T[k, :, 1] + T[k, :, 3]) / 2, T[k, :, 2] - T[k, :, 0], T[k, :, 3] - T[k, :, 1]], 1)
        c = np.stack([np.interp(t, t[ok], c[ok, j]) for j in range(4)], 1)       # straight across gaps: a free smoother overshoots
        c = smooth(c, np.ones(len(t)), fps, 3)
        o[k] = np.stack([c[:, 0] - c[:, 2] / 2, c[:, 1] - c[:, 3] / 2, c[:, 0] + c[:, 2] / 2, c[:, 1] + c[:, 3] / 2], 1)
    return o


# ---------------------------------------------------------------- landmarks
def _torso_colour(im, p, proto):
    """distance of the pose's own chest / hips / legs colours to every dancer's outfit"""
    y0, y1 = p[[0, 11, 12], 1].min(), p[27:33, 1].max()
    cx = p[[11, 12, 23, 24], 0].mean()
    h = max(30, y1 - y0)
    c = colours(im, [cx - 0.2 * h, y0 - 0.06 * h, cx + 0.2 * h, y1])
    return np.sqrt(np.maximum(0, 1 - proto @ c / np.maximum(np.linalg.norm(proto, axis=1), 1e-9)))


def _landmarks(job):
    f, a, b, T, seen, proto, body = job
    from mediapipe.tasks import python as P
    from mediapipe.tasks.python import vision as V
    K = len(T)
    lm = X.Landmarkers('cpu', body)
    pose = V.PoseLandmarker.create_from_options(V.PoseLandmarkerOptions(base_options=P.BaseOptions(model_asset_path=X.model(body)), running_mode=V.RunningMode.IMAGE,
                                                                       num_poses=3, min_pose_detection_confidence=0.35, min_pose_presence_confidence=0.35))
    out, names, amb, cam = [X.blank(b - a) for _ in range(K)], [], np.zeros((K, b - a)), X.CameraCheck()
    camv = np.zeros((b - a, 5), np.float32)
    for i, im in frames(f, a, b):
        j, H, W = i - a, im.shape[0], im.shape[1]
        cand = []
        for k in range(K):
            x0, y0, x1, y1 = T[k][i]
            c, half = np.array([(x0 + x1) / 2, (y0 + y1) / 2]), 0.62 * max(y1 - y0, x1 - x0)
            size = int(np.clip(2 * half, 384, 1024))
            r = pose.detect(lm.image(X.crop(im, c, half, size)))
            for q, qw in zip(r.pose_landmarks, r.pose_world_landmarks):
                p = np.array([[u.x, u.y, u.z] for u in q])
                img = np.concatenate([c + (p[:, :2] - 0.5) * 2 * half, p[:, 2:] * 2 * half], 1)
                vis = np.array([min(u.visibility, u.presence) for u in q])
                vis[(img[:, 0] < 0) | (img[:, 0] > W) | (img[:, 1] < 0) | (img[:, 1] > H)] *= 0.2
                cand.append((img, np.array([[u.x, u.y, u.z] for u in qw]), vis, k))
        uniq = []                       # the same body found in two crops counts once
        for q in sorted(cand, key=lambda q: -q[2].mean()):
            s = max(20, np.ptp(q[0][:, 1]))
            if all(np.median(np.linalg.norm(q[0][11:, :2] - r[0][11:, :2], axis=1)) > 0.07 * s for r in uniq):
                uniq.append(q)
        if uniq:
            C = np.zeros((len(uniq), K))
            for u, q in enumerate(uniq):
                bb = [q[0][:, 0].min(), q[0][:, 1].min(), q[0][:, 0].max(), q[0][:, 1].max()]
                dc = _torso_colour(im, q[0], proto)
                for k in range(K):
                    t = T[k][i]
                    d = np.hypot((bb[0] + bb[2] - t[0] - t[2]) / 2, (bb[1] + bb[3] - t[1] - t[3]) / 2) / (t[3] - t[1])
                    C[u, k] = 2.2 * d + 1 - iou(bb, t) + 1.2 * dc[k]
            for u, k in zip(*linear_sum_assignment(C)):
                img, world, vis, _ = uniq[u]
                t = T[k][i]
                if C[u, k] > 2.1 or np.hypot(img[23:25, 0].mean() - (t[0] + t[2]) / 2, 0) > 0.6 * (t[3] - t[1]):
                    continue
                o = out[k]
                o['img'][j], o['world'][j], o['vis'][j] = img, world, vis
                X.hands_face(lm, im, img, vis, o, j, names)
        for k in range(K):
            out[k]['time'][j] = i
        camv[j] = cam(im, np.concatenate([np.array([[t[0], t[1], 0], [t[2], t[3], 0]]) for t in T[:, i]]).reshape(K, 2, 3))
    pose.close(); lm.close()
    for o in out:
        o['cam'][:] = camv
    return a, out, names


def landmarks(f, d, T, proto, fps, body='pose_landmarker_heavy', log=print):
    key = hashlib.sha256(T.tobytes() + proto.tobytes() + json.dumps([str(f), body, X.VERSION, VERSION, LM_VERSION]).encode()).hexdigest()[:10]
    c = Path(d) / f'people-{key}.npz'
    K, n = T.shape[:2]
    if not c.exists():
        B = fill(T, fps)
        with ProcessPoolExecutor(JOBS) as ex:
            rs = sorted(ex.map(_landmarks, [(f, a, b, B, np.isfinite(T[:, :, 0]), proto, body) for a, b in spans(n)]), key=lambda r: r[0])
        z = {f'{k}/{v}': np.concatenate([r[1][k][v] for r in rs]) for k in range(K) for v in rs[0][1][k]}
        nm = [r[2] for r in rs if r[2]]
        np.savez_compressed(c, names=np.array(nm[0] if nm else []), **z)
    z = np.load(c)
    out = []
    for k in range(K):
        o = {v.split('/')[1]: z[v].copy() for v in z.files if v.startswith(f'{k}/')}
        o['time'], o['names'] = o['time'] / fps, z['names']
        out.append(o)
    log('landmarks: seen %', [round(100 * float(np.isfinite(o['world'][:, 0, 0]).mean()), 1) for o in out])
    return out


LM_VERSION = 1
