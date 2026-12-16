# Independent studio review

Claude reviewed the studio source snapshot read-only. Verdict was pass with fixes.

- 1 rejected for the supported environment. Flask is pinned to 3.1.3 in requirements-catalog.txt. The forged host regression returns 400.
- 2 accepted. Catalog rows retain the captured scene even after another bookmark. Browser regression uses 0 s and 1 s.
- 3 accepted in part. Existing endpoint tests outside the packet cover JPEG and origin checks. Added provider budget, timeout, malformed response and source-change coverage.
- 4 accepted. Catch the explicit futures timeout exception. Python 3.10 was not run.
- 5 deferred. A stuck resolver can occupy the single provider slot beyond the caller timeout. Starting a socket timer before a socket exists cannot interrupt DNS. Keep bounded concurrency. Isolate resolution in a killable worker before public hosting.
- 6 accepted. Reject oversized preview JPEGs with recovery guidance before upload.
- 7 accepted. Only HTTP(S) catalog source URLs become links.
- 8 accepted. Sending a crop keeps its timestamp for results without creating a bookmark.
