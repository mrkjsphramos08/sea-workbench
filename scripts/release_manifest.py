"""Identify release verification inputs without build caches or circular report hashes."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
CONFIG = {"package.json", "bun.lock", "next.config.ts", "next-env.d.ts", "tsconfig.json",
          "postcss.config.mjs", "eslint.config.mjs", ".eslintrc.json", "metadata.json"}
CONTRACTS = {"docs/SEA_SCIENTIFIC_MODEL_SPECIFICATION_PHASE_10_4.md",
             "docs/SEA_MODEL_VALIDATION_REFERENCE_CASES.md",
             "docs/SEA_SCIENTIFIC_MODEL_REVIEW_DECISIONS.md",
             "docs/PHASE_10_4B_IMPLEMENTATION_PLAN.md",
             "docs/PHASE_10_4B_COMPLETION_REPORT.md"}


def manifest():
    paths = set(subprocess.check_output(
        ["git", "ls-files", "-c", "-o", "--exclude-standard"], cwd=ROOT, text=True).splitlines())
    files = [{"path": name, "sha256": hashlib.sha256((ROOT / name).read_bytes()).hexdigest()}
             for name in sorted(paths)
             if name in CONFIG | CONTRACTS or name.startswith(("app/", "src/", "hooks/", "lib/", "public/", "scripts/"))]
    text = "".join(f"{item['path']} {item['sha256']}\n" for item in files)
    return {"algorithm": "SHA256 of ordinal-sorted path + space + lowercase file SHA256 + LF",
            "fileCount": len(files), "fingerprint": hashlib.sha256(text.encode()).hexdigest(), "files": files}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", type=Path)
    parser.add_argument("--check", type=Path)
    args = parser.parse_args()
    actual = manifest()
    if args.check:
        expected = json.loads(args.check.read_text(encoding="utf-8"))
        if actual != expected:
            raise SystemExit("Release verification input mismatch")
    if args.write:
        args.write.write_text(json.dumps(actual, indent=2) + "\n", encoding="utf-8")
    print(f"{actual['fileCount']} inputs: {actual['fingerprint']}")
