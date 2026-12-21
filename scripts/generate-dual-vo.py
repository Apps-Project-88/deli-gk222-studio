import asyncio
import json
import os
import subprocess
import edge_tts

OUT_DIR = os.path.abspath("video/assets")
os.makedirs(OUT_DIR, exist_ok=True)

LANG_CONFIG = {
    "en": {
        "voice": "en-US-AndrewMultilingualNeural",
        "fallback": "en-US-GuyNeural",
        "rate": "+8%",
        "manifest": "vo-manifest-en.json",
        "scenes": [
            {
                "id": "intro",
                "file": "vo-en-1.mp3",
                "text": "Meet DeliScan Studio — the clean English and Malay scanner app built for your Deli GK222. Zero Chinese drivers, clear labeled buttons with hover tips, and instant switch between English and Bangsar Malay.",
            },
            {
                "id": "rightclick",
                "file": "vo-en-2.mp3",
                "text": "Scan continuously with hands-free Auto-Turn, Manual click, or a custom Timer from one to sixty seconds. Whenever your document changes, just right-click the display to switch or add a Category folder — your previous batch auto-saves with your choice of twenty-two completion sounds.",
            },
            {
                "id": "modes",
                "file": "vo-en-3.mp3",
                "text": "Every document type is covered: forty-six kilobyte Petty Receipts, ID Card Front and Back, Multi-Receipt split, and Book Mode with automatic curve flattening. Turn on Light Boost for dim desks, and rigid Auto-Straighten keeps tilted fast scans perfectly level without distorting text.",
            },
            {
                "id": "editor",
                "file": "vo-en-4.mp3",
                "text": "Need a quick touch-up? Double-click any scanned page to open the full-screen Editor. Zoom in, sketch notes, highlight key lines, whiteout erase, redact private info, or add text — with instant rotate, auto-straighten, and full undo.",
            },
            {
                "id": "ocrai",
                "file": "vo-en-5.mp3",
                "text": "Turn on offline OCR to make every PDF searchable in English, Malay, and Chinese, with built-in QR and barcode detection. Or add your own Gemini API key for one-click AI smart naming straight into your local category folders.",
            },
            {
                "id": "install",
                "file": "vo-en-6.mp3",
                "text": "Go to docscanner.labbwork.com on Windows or Mac. Install as a desktop app in one click, or grab the Portable Offline ZIP. Plug in your GK222, right-click to sort, and scan effortlessly.",
            },
        ],
    },
    "bm": {
        "voice": "ms-MY-OsmanNeural",
        "fallback": "ms-MY-YasminNeural",
        "rate": "+8%",
        "manifest": "vo-manifest-bm.json",
        "scenes": [
            {
                "id": "intro",
                "file": "vo-bm-1.mp3",
                "text": "Kenalkan DeliScan Studio — app scanner English dan Malay khas untuk Deli GK222 anda. Tak perlu driver China, semua button ada label dan hover tip, dan boleh switch terus antara English dengan Malay Bangsar.",
            },
            {
                "id": "rightclick",
                "file": "vo-bm-2.mp3",
                "text": "Scan continuous tanpa henti guna Auto-Turn, Manual click, atau custom Timer dari satu sampai enam puluh saat. Bila dokumen bertukar, right-click je dekat display untuk pilih atau add Category folder baru — batch lama terus auto-save dengan dua puluh dua pilihan sound.",
            },
            {
                "id": "modes",
                "file": "vo-bm-3.mp3",
                "text": "Semua jenis dokumen boleh settle: Petty Receipt ringan empat puluh enam kilobyte, ID Card depan belakang, Multi-Receipt split, dan Book Mode yang auto-betulkan curve buku. On Light Boost untuk meja gelap, dan Auto-Tegak luruskan scan senget tanpa text lari.",
            },
            {
                "id": "editor",
                "file": "vo-bm-4.mp3",
                "text": "Nak edit cepat? Double-click je mana-mana page untuk buka full-screen Editor. Boleh zoom, sketch, highlight, whiteout erase, tutup info sensitif, atau tambah text — lengkap dengan rotate, auto-tegak, dan undo.",
            },
            {
                "id": "ocrai",
                "file": "vo-bm-5.mp3",
                "text": "On offline OCR supaya setiap PDF boleh search text dalam English, Malay, dan Chinese, siap baca QR dan barcode automatik. Nak lagi laju, masukkan Gemini API key sendiri untuk AI smart naming terus ke local category folder anda.",
            },
            {
                "id": "install",
                "file": "vo-bm-6.mp3",
                "text": "Buka docscanner.labbwork.com dekat Windows atau Mac. Install jadi desktop app dengan satu click, atau download Portable Offline ZIP. Cucuk GK222 anda, right-click untuk sort folder, dan scan dalam beberapa saat.",
            },
        ],
    },
}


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


def group_words_into_captions(words, max_words=7, max_chars=48):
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


async def synth_scene(text: str, voice: str, fallback: str, rate: str, out_mp3: str):
    for v in (voice, fallback):
        try:
            comm = edge_tts.Communicate(text, voice=v, rate=rate, boundary="WordBoundary")
            words = []
            with open(out_mp3, "wb") as f:
                async for chunk in comm.stream():
                    if chunk["type"] == "audio":
                        f.write(chunk["data"])
                    elif chunk["type"] == "WordBoundary":
                        start_s = chunk["offset"] / 10_000_000.0
                        dur_s = chunk["duration"] / 10_000_000.0
                        words.append({"text": chunk["text"], "start": start_s, "end": start_s + dur_s})
            if os.path.exists(out_mp3) and os.path.getsize(out_mp3) > 1024:
                return v, words
        except Exception as exc:
            print(f"Voice {v} failed ({exc}), trying fallback...")
    raise RuntimeError(f"Failed to synthesize voiceover for {out_mp3}")


async def generate_lang(lang_key: str):
    cfg = LANG_CONFIG[lang_key]
    manifest = {"lang": lang_key, "voice": cfg["voice"], "scenes": [], "totalDuration": 0.0}
    cursor = 0.0

    for sc in cfg["scenes"]:
        out_mp3 = os.path.join(OUT_DIR, sc["file"])
        used_voice, words = await synth_scene(sc["text"], cfg["voice"], cfg["fallback"], cfg["rate"], out_mp3)
        manifest["voice"] = used_voice
        dur = probe_duration(out_mp3)
        vo_delay = 0.35
        scene_dur = round(dur + 1.0, 2)

        # Fallback if a voice doesn't emit WordBoundary events
        if not words:
            raw_tokens = sc["text"].split()
            step = dur / max(1, len(raw_tokens))
            words = [
                {"text": tok, "start": round(i * step, 3), "end": round((i + 1) * step, 3)}
                for i, tok in enumerate(raw_tokens)
            ]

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
    with open(os.path.join(OUT_DIR, cfg["manifest"]), "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2, ensure_ascii=False)
    return {
        "lang": lang_key,
        "voice": manifest["voice"],
        "totalDuration": manifest["totalDuration"],
        "sceneCount": len(manifest["scenes"]),
        "captionCount": sum(len(s["captions"]) for s in manifest["scenes"]),
    }


async def main():
    res_en = await generate_lang("en")
    res_bm = await generate_lang("bm")
    print(json.dumps({"ok": True, "en": res_en, "bm": res_bm}, indent=2))


if __name__ == "__main__":
    asyncio.run(main())
