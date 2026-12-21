import asyncio
import json
import os
import subprocess
import edge_tts

OUT_DIR = os.path.abspath("video/assets")
os.makedirs(OUT_DIR, exist_ok=True)

VOICE = "en-US-AndrewMultilingualNeural"
RATE = "+4%"

SCENES = [
    {
        "id": "intro",
        "file": "vo-1.mp3",
        "text": "Meet DeliScan Studio — a clean English and Malay scanner app built for your Deli GK222. Works directly on Windows and Mac, with zero Chinese drivers.",
    },
    {
        "id": "rightclick",
        "file": "vo-2.mp3",
        "text": "Scanning is effortless and one-handed. Keep flipping pages to continuously scan into the same PDF. Whenever the document changes, just right-click the camera to switch or add a new category folder — your current batch saves automatically.",
    },
    {
        "id": "compact",
        "file": "vo-3.mp3",
        "text": "Small petty cash receipts stay super light — around forty-six kilobytes per page, auto-cropped and whitened for crisp printing. You can also tune live light, exposure, and anti-glare right inside the app.",
    },
    {
        "id": "ocrai",
        "file": "vo-4.mp3",
        "text": "Enable offline OCR for searchable PDFs in English, Malay, and Chinese — or add your own Gemini API key for one-click AI smart naming straight into your local category folders.",
    },
    {
        "id": "install",
        "file": "vo-5.mp3",
        "text": "Visit docscanner.labbwork.com on Windows or Mac, install as an offline desktop app in one click, or download the portable ZIP. Plug in your GK222, right-click to sort, and scan in seconds.",
    },
]


def probe_duration(path: str) -> float:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            path,
        ],
        text=True,
    ).strip()
    return round(float(out), 3)


def group_words_into_captions(words, max_words=7, max_chars=46):
    groups = []
    cur = []
    cur_chars = 0
    for w in words:
        text = w["text"].strip()
        if not text:
            continue
        would_exceed = (len(cur) >= max_words) or (cur_chars + len(text) + 1 > max_chars and len(cur) >= 3)
        if cur and would_exceed:
            groups.append(
                {
                    "text": " ".join(x["text"] for x in cur),
                    "start": round(cur[0]["start"], 3),
                    "end": round(cur[-1]["end"], 3),
                }
            )
            cur = []
            cur_chars = 0
        cur.append(w)
        cur_chars += len(text) + 1
        # Break naturally at sentence endings
        if text.endswith((".", "!", "?", "—")) and len(cur) >= 3:
            groups.append(
                {
                    "text": " ".join(x["text"] for x in cur),
                    "start": round(cur[0]["start"], 3),
                    "end": round(cur[-1]["end"], 3),
                }
            )
            cur = []
            cur_chars = 0
    if cur:
        groups.append(
            {
                "text": " ".join(x["text"] for x in cur),
                "start": round(cur[0]["start"], 3),
                "end": round(cur[-1]["end"], 3),
            }
        )
    return groups


async def main():
    manifest = {"voice": VOICE, "scenes": [], "totalDuration": 0.0}
    cursor = 0.0

    for sc in SCENES:
        out_mp3 = os.path.join(OUT_DIR, sc["file"])
        comm = edge_tts.Communicate(sc["text"], voice=VOICE, rate=RATE, boundary="WordBoundary")
        words = []
        with open(out_mp3, "wb") as f:
            async for chunk in comm.stream():
                if chunk["type"] == "audio":
                    f.write(chunk["data"])
                elif chunk["type"] == "WordBoundary":
                    start_s = chunk["offset"] / 10_000_000.0
                    dur_s = chunk["duration"] / 10_000_000.0
                    words.append({"text": chunk["text"], "start": start_s, "end": start_s + dur_s})

        dur = probe_duration(out_mp3)
        vo_delay = 0.35
        scene_dur = round(dur + 1.05, 2)
        local_caps = group_words_into_captions(words)
        global_caps = [
            {
                "text": c["text"],
                "start": round(cursor + vo_delay + c["start"], 3),
                "end": round(cursor + vo_delay + c["end"] + 0.12, 3),
            }
            for c in local_caps
        ]

        manifest["scenes"].append(
            {
                "id": sc["id"],
                "file": sc["file"],
                "sceneStart": round(cursor, 2),
                "sceneDuration": scene_dur,
                "voStart": round(cursor + vo_delay, 2),
                "voDuration": dur,
                "captions": global_caps,
            }
        )
        cursor = round(cursor + scene_dur, 2)

    manifest["totalDuration"] = round(cursor, 2)
    with open(os.path.join(OUT_DIR, "vo-manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)

    print(json.dumps({"ok": True, "totalDuration": manifest["totalDuration"], "sceneCount": len(manifest["scenes"])}))


if __name__ == "__main__":
    asyncio.run(main())
