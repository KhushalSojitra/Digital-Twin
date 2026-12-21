#!/usr/bin/env python3
"""Time Machine walk processing, step 1 (local folder mode).

Reads <folder>/jobs/<walk>.json, writes <folder>/results/<walk>/result.json and one 360 frame
per second to <folder>/results/<walk>/frames/.

Path (this version): straight lines between the points the office fixed (start, known points,
end), ordered by time. Stretches far from any fixed point get low confidence, so Review flags
them. Visual tracking (following the camera frame by frame) replaces the straight lines in the
next version; the input/output files stay the same.

Usage: python3 process_walk.py <folder> <walkId> [--width 2048]
Needs ffmpeg on PATH.
"""
import json
import math
import subprocess
import sys
from pathlib import Path


def frames(video: Path, out: Path, offset: float, width: int, names: list):
    out.mkdir(parents=True, exist_ok=True)
    pattern = out / f"{video.stem}_%05d.jpg"
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(video), "-vf", f"fps=1,scale={width}:-2", "-q:v", "3", str(pattern)], check=True)
    got = sorted(out.glob(f"{video.stem}_*.jpg"))
    for i, f in enumerate(got):
        names.append((offset + i, f.name))
    return len(got)


def main():
    folder, wid = Path(sys.argv[1]), sys.argv[2]
    width = int(sys.argv[sys.argv.index("--width") + 1]) if "--width" in sys.argv else 2048
    job = json.loads((folder / "jobs" / f"{wid}.json").read_text())
    res = folder / "results" / wid
    shots = []
    t0 = 0.0
    for v in job["videos"]:
        p = folder / v["name"]
        # The app may use a browser-size copy (<name>_preview.mp4); frames come from the full-size original.
        orig = folder / v["name"].replace("_preview.mp4", ".mp4")
        if orig != p and orig.exists():
            p = orig
        if p.suffix.lower() not in (".mp4", ".mov") or not p.exists():
            print(f"skip {v['name']} (not an MP4 in the folder)")
            t0 += v.get("seconds") or 0
            continue
        n = frames(p, res / "frames", t0, width, shots)
        t0 += max(n, v.get("seconds") or 0)

    fixed = [x for x in ([job.get("start")] + job.get("known", []) + [job.get("end")]) if x]
    fixed.sort(key=lambda x: x["t"])
    if not fixed:
        sys.exit("No start, end or known point in the job: cannot place the walk")

    def place(t):
        if t <= fixed[0]["t"]:
            a = b = fixed[0]
        elif t >= fixed[-1]["t"]:
            a = b = fixed[-1]
        else:
            a = max((f for f in fixed if f["t"] <= t), key=lambda f: f["t"])
            b = min((f for f in fixed if f["t"] >= t), key=lambda f: f["t"])
        k = 0 if b["t"] == a["t"] else (t - a["t"]) / (b["t"] - a["t"])
        x, y = a["x"] + (b["x"] - a["x"]) * k, a["y"] + (b["y"] - a["y"]) * k
        heading = math.degrees(math.atan2(b["x"] - a["x"], -(b["y"] - a["y"]))) if b is not a else (a.get("heading") or 0)
        gap = min(abs(t - f["t"]) for f in fixed)
        conf = max(0.2, 1 - gap / 30)  # sure near fixed points, unsure 30 s away
        return round(x, 1), round(y, 1), round(heading, 1), round(conf, 2)

    path = []
    for t, name in shots or [(float(s), None) for s in range(int(t0) + 1)]:
        x, y, h, c = place(t)
        path.append({"t": t, "x": x, "y": y, "heading": h, "conf": c, **({"frame": name} if name else {})})
    photos = []
    for ph in job.get("photos", []):
        # photo time in the walk = its clock time minus the first video's start
        if ph.get("at") and job["videos"] and job["videos"][0].get("at"):
            from datetime import datetime
            t = (datetime.fromisoformat(ph["at"]) - datetime.fromisoformat(job["videos"][0]["at"])).total_seconds()
            x, y, _, _ = place(t)
            photos.append({"name": ph["name"], "t": round(t), "x": x, "y": y})
    res.mkdir(parents=True, exist_ok=True)
    out = {"walkId": wid, "path": path, "photos": photos, "notes": f"Step 1: straight lines between {len(fixed)} fixed points; {len(shots)} frames"}
    (res / "result.json").write_text(json.dumps(out))
    print(f"wrote {res/'result.json'}: {len(path)} points, {len(photos)} photos")


if __name__ == "__main__":
    main()
