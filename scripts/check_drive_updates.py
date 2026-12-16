#!/usr/bin/env python3
"""Read-only Google Drive scanner for new exam files under 安博安筑／期末考."""

import json
import os
import subprocess
import sys
import time
from pathlib import Path

FOLDER_MIME = "application/vnd.google-apps.folder"
BACKOFFS = [5, 12, 25, 45]
CALL_DELAY = 1.8

MANIFEST_PATH = Path(__file__).resolve().parent / "ingested_drive_files.json"


def gdrive_ls(folder_id: str) -> list[dict]:
    """List children of a Drive folder with rate-limit backoff."""
    for attempt in range(len(BACKOFFS) + 1):
        res = subprocess.run(
            ["gdrive", "readonly", "ls", folder_id, "--max", "0", "--json"],
            capture_output=True,
            text=True,
        )
        if res.returncode == 0:
            raw = (res.stdout or "").strip()
            return json.loads(raw) if raw else []
        err = (res.stderr or "") + (res.stdout or "")
        if attempt < len(BACKOFFS):
            wait_s = BACKOFFS[attempt]
            print(
                f"[retry {attempt + 1}] folder={folder_id} err={err.strip()[:120]} -> sleep {wait_s}s",
                file=sys.stderr,
            )
            time.sleep(wait_s)
        else:
            raise RuntimeError(f"gdrive ls failed for {folder_id}: {err.strip()}")
    return []


def scan_folder(
    folder_id: str,
    folder_path: str,
    ignored_ids: set[str],
    results: list[dict],
) -> None:
    entries = gdrive_ls(folder_id)
    for item in entries:
        item_id = item.get("id", "")
        name = item.get("name", "")
        mime = item.get("mimeType", "")
        if item_id in ignored_ids:
            continue
        if mime == FOLDER_MIME:
            time.sleep(CALL_DELAY)
            scan_folder(item_id, f"{folder_path}/{name}", ignored_ids, results)
        else:
            results.append(
                {
                    "id": item_id,
                    "name": name,
                    "mimeType": mime,
                    "modifiedTime": item.get("modifiedTime", ""),
                    "size": item.get("size", ""),
                    "folderPath": folder_path,
                }
            )


def main() -> int:
    with open(MANIFEST_PATH, "r", encoding="utf-8") as f:
        manifest = json.load(f)

    root_id = manifest["rootFolderId"]
    root_name = manifest.get("rootFolderName", root_id)
    ignored_ids = set(manifest.get("ignoredFolderIds", []))
    ingested_ids = {item["id"] for item in manifest.get("ingestedFiles", [])}

    all_files: list[dict] = []
    scan_folder(root_id, root_name, ignored_ids, all_files)

    new_files = [f for f in all_files if f["id"] not in ingested_ids]

    print(f"掃描資料夾：{root_name} ({root_id})")
    print(f"雲端有效檔案總數：{len(all_files)}（已略過重複題目卷資料夾 {len(ignored_ids)} 個）")
    print(f"已匯入清單檔案數：{len(ingested_ids)}")

    if not new_files:
        print(f"✅ 雲端硬碟沒有尚未匯入的新試卷（已匯入 {len(ingested_ids)} 個檔案）")
        return 0

    print(f"\n🆕 發現 {len(new_files)} 個尚未匯入的新檔案：")
    for idx, nf in enumerate(new_files, 1):
        print(
            f"  {idx}. {nf['name']}\n"
            f"     路徑：{nf['folderPath']}\n"
            f"     Drive ID：{nf['id']} | 更新時間：{nf['modifiedTime']}"
        )

    if "--json" in sys.argv:
        print("\n---JSON---")
        print(json.dumps(new_files, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
