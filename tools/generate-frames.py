"""
Génère les frames d'assemblage de la Mercedes C63 AMG via Gemini Nano Banana.

Pipeline calqué sur cisme-padel/tools/generate-jerseys.py.
"""
import base64
import json
import os
import sys
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
PROJECT_ROOT = HERE.parent
OUTPUT_DIR = PROJECT_ROOT / "assets" / "frames"
SETTINGS_FILE = Path.home() / ".claude" / "settings.json"

MODEL = "gemini-3.1-flash-image-preview"
ASPECT_RATIO = "16:9"
RESOLUTION = "2K"

COMMON_STYLE = (
    " High-end automotive editorial photography, dark moody studio with deep matte black floor, "
    "single dramatic top-down rim light, volumetric haze, cinematic depth of field, "
    "pure black background gradient, professional product shot for luxury campaign. "
    "Ultra detailed, hyper realistic, 8K, octane render quality, premium magazine cover style. "
    "Negative: no people, no text overlay, no logo watermark, no copyright marks."
)

# 7 frames showing progressive assembly of a Mercedes-AMG C63 (W205 black series style)
# from chassis floating in dark studio → fully built supercar.
FRAMES = [
    {
        "slug": "01-chassis",
        "prompt": (
            "A bare carbon-fiber and steel monocoque chassis of a Mercedes-AMG C63 floating "
            "in pitch-black studio, no body panels, no wheels, no doors. Just the skeletal frame, "
            "exposed crash structure, raw aluminum subframe, sitting on a glossy black reflective floor. "
            "Single dramatic rim light from top-left highlighting the metallic spine. "
            "Three-quarter front angle, low camera position, cinematic."
        ),
    },
    {
        "slug": "02-engine",
        "prompt": (
            "The same Mercedes-AMG C63 chassis from the previous frame, now with the massive "
            "AMG handcrafted 4.0L V8 biturbo engine installed in the bay, intake manifolds visible, "
            "polished red engine cover with 'AMG' lettering, ceramic exhaust manifolds glowing faintly. "
            "Still no body panels, no wheels. Studio black, top-left rim light. "
            "Three-quarter front angle, low camera, cinematic."
        ),
    },
    {
        "slug": "03-wheels",
        "prompt": (
            "Same C63 AMG chassis with engine, now with the four signature AMG forged matte black "
            "multi-spoke 19-inch wheels mounted, red Brembo brake calipers visible behind, "
            "low-profile Michelin Pilot Sport tires. Still no body panels — exposed frame and engine. "
            "Reflective black studio floor, top rim light, three-quarter front, low cinematic angle."
        ),
    },
    {
        "slug": "04-body",
        "prompt": (
            "Same C63 build, now with the matte black aerodynamic body panels installed: "
            "wide AMG fenders, bonnet with twin power bulges, panoramic roof, signature AMG front "
            "splitter, but DOORS STILL OPEN/MISSING on both sides showing the interior cage. "
            "Studio black background, dramatic top rim light, three-quarter front view, cinematic."
        ),
    },
    {
        "slug": "05-doors",
        "prompt": (
            "Same matte black C63 AMG, now with both doors installed and closed flush. "
            "Carbon-fiber side mirrors, AMG side skirts, badge 'C 63' on the front fender. "
            "Headlights OFF (no light emission yet). Black studio, top rim light, "
            "three-quarter front three-quarter, low cinematic angle. Polished black floor reflection."
        ),
    },
    {
        "slug": "06-lights-on",
        "prompt": (
            "The completed Mercedes-AMG C63 in matte black, now with full LED headlights ON, "
            "DRL signature glowing bright white, taillights softly glowing red, "
            "menacing front grille with AMG Panamericana vertical bars chrome. "
            "Three-quarter front view, dramatic studio black, top rim light, low cinematic angle, "
            "subtle volumetric light fog, dust particles in beam."
        ),
    },
    {
        "slug": "07-hero",
        "prompt": (
            "Hero beauty shot of the Mercedes-AMG C63 W205 Black Series in matte black, "
            "lights on, parked at three-quarter front angle on glossy black floor in a dark studio. "
            "Single dramatic spotlight from above and slightly behind, creating long shadow. "
            "Subtle haze and dust catching the light beams, hyper realistic, magazine cover quality. "
            "Wide cinematic composition, low camera, slight tire smoke at the rear hinting motion."
        ),
    },
]


def get_api_key():
    with open(SETTINGS_FILE, "r", encoding="utf-8") as f:
        s = json.load(f)
    return s["mcpServers"]["nanobanana-mcp"]["env"]["GOOGLE_AI_API_KEY"]


def generate_image(prompt, api_key, slug):
    full = prompt + COMMON_STYLE
    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}"
        f":generateContent?key={api_key}"
    )
    body = {
        "contents": [{"parts": [{"text": full}]}],
        "generationConfig": {
            "responseModalities": ["IMAGE"],
            "imageConfig": {"aspectRatio": ASPECT_RATIO},
        },
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=180) as r:
        data = json.loads(r.read())
    for cand in data.get("candidates", []):
        for part in cand.get("content", {}).get("parts", []):
            inline = part.get("inlineData") or part.get("inline_data")
            if inline and inline.get("data"):
                return base64.b64decode(inline["data"])
    raise RuntimeError(f"No image returned for {slug}: {json.dumps(data)[:300]}")


def main():
    only = sys.argv[1] if len(sys.argv) > 1 else None
    api_key = get_api_key()
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    failed = []
    todo = [f for f in FRAMES if not only or only in f["slug"]]
    print(f"Generating {len(todo)} frames -> {OUTPUT_DIR}")
    for f in todo:
        slug = f["slug"]
        outfile = OUTPUT_DIR / f"{slug}.png"
        if outfile.exists() and outfile.stat().st_size > 50_000:
            print(f"  [skip] {slug} (already exists)")
            continue
        print(f"  [gen ] {slug} ...", end=" ", flush=True)
        try:
            img = generate_image(f["prompt"], api_key, slug)
            with open(outfile, "wb") as out:
                out.write(img)
            print(f"OK ({len(img)//1024} KB)")
        except Exception as e:
            failed.append(slug)
            print(f"FAIL {e}")
    if failed:
        print(f"\nFAILED: {failed}")
        sys.exit(1)
    print(f"\nDone. {len(todo) - len(failed)}/{len(todo)} frames in {OUTPUT_DIR}")


if __name__ == "__main__":
    main()
