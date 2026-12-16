# AMO-004 · Discover review

The local comparison covers the existing uncommitted Discover design on top of `19dc9f8`. The [gallery](screens/discover-v2/amo-004.html) stays local under the repository's existing screenshot exclusion. No new library or external design asset was added.

## Independent review of the local launcher

A separate read-only Codex reviewer checked the launcher in isolation. This was a substitute for Claude review. No external review service received code.

| Finding | Decision and evidence |
| --- | --- |
| An API could exit while Next kept serving | Accepted. The launcher tracks each child process. Stopping the demo FastAPI child terminated the group and released the three ports. |
| A failed health check lacked a service name | Accepted. Startup failures identify the service, port and failure. |
| Demo and historical data could diverge | Accepted. The two backends share an explicit demo catalogue and optional historical archive. The launcher checks the reviewed checksum before and after startup. |
| Checking a single product could miss other price differences | Accepted. The launcher compares every ID, name, category, source and integer price. The regression changes the first price and leaves the last untouched. |
| A build interrupted before supervision could orphan processes | Accepted. The build now runs in its own process group under the termination handler. Terminating the launcher during a simulated build stopped the child and returned 130. |

## Runtime checks

- Both local APIs returned 14 demo records in demo mode. Validated mode returned those 14 plus 1,351 historical records. No live retailer prices were checked.
- With a fresh local workspace, foreign and missing origins returned HTTP 403. The allowed origin reached validation, and browser save and reload checks exercised valid writes.
- Chrome measurements used a local production build. A five-second scroll covered the pinned story. Separate 1.8-second stationary samples covered both themes at 390, 768 and 1440 CSS pixels.
- Developer tools retained inspected elements during the initial memory test. After removing element handles and clearing console entries between measurements, the DOM and listener counts stabilized over 12 navigation cycles. This short run cannot establish long-term heap stability.
- [Magic UI](https://github.com/magicuidesign/magicui/blob/main/LICENSE.md), [React Bits](https://github.com/DavidHDev/react-bits/blob/main/LICENSE.md) and [GSAP](https://gsap.com/standard-license/) were checked against the [existing notices](../apps/web/THIRD_PARTY_NOTICES.md). Existing component restrictions still apply.

[Local measurements](screens/discover-v2/amo-004-metrics.json) include the individual before and after samples. Average task time at Select fell from 219 ms to 126 ms per 1.8 seconds. The final 5-second scroll measured 60.1 Hz on desktop, 60.2 Hz on tablet and 53.6 Hz on mobile emulation. These are browser animation callbacks. GPU utilization and physical mobile performance remain unmeasured.
