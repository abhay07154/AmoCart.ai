# Use a historical Amazon catalog for the local video demo

Use Karkavelraj Ajay’s Amazon Sales Dataset version 1 under CC BY-NC-SA 4.0 for the noncommercial demo. Amazon Reviews 2023 remains a candidate if its downstream use terms are confirmed. Deduplicate records by ASIN using the first source row. Import product fields and omit all review and reviewer data.

The browser opens the local video. The user can mark a timestamp, search historical products and add confirmed items to a session cart. If vision is enabled, an explicit button sends a reduced JPEG of the current frame to OpenAI. The response supplies only search terms. The browser requires user selection before adding a product to the cart.
