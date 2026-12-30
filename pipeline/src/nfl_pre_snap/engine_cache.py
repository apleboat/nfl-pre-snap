"""Tell the engine to forget its saved answers after new data is committed."""

import os
from urllib.request import Request, urlopen


def clear():
    secret = os.getenv("PRESNAP_INTERNAL_SECRET", "").strip()
    if not secret:
        return
    base = os.getenv("PRESNAP_ENGINE_URL", "http://localhost:8080")
    try:
        with urlopen(Request(f"{base}/internal/cache/clear", method="POST",
                             headers={"X-Internal-Secret": secret}), timeout=10):
            print("Engine cache cleared")
    except (OSError, ValueError) as exc:
        # The data is already committed. Saved answers expire on their own within 30 minutes.
        print(f"Engine cache not cleared: {exc}")
