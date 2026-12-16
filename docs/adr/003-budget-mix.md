# Local budget mixes and video highlights

The planner maximizes the number of displayed products under an INR limit, subject to pinned items. For equal value per item, the cheapest k items minimize spend for any k. It does not assess compatibility or predict quality. The server accepts at most 18 distinct catalog IDs, a required subset, and integer paise. It reads prices from the loaded snapshot and never creates an order.

The browser keeps saved ID sets and a save time in IndexedDB, scoped to this origin and catalog. Reloading fetches current records. No durable cart, cloud sync, identity service, video storage or database server is needed for this single-device preview. Other people sharing the same browser profile can see saved selections. Removing a selection deletes its local record.

The filmstrip uses a second muted local decoder, bounded to 24 seeks and a 12-second sampling timeout. Greedy farthest-point selection uses RGB differences and temporal separation. This can miss short cuts. The manual timeline stays available. No model inference or network expense is involved in this operation.

Rollback by restoring the previous templates, scripts and Flask routes. Saved selections can remain in browser storage. No server migration is necessary.
