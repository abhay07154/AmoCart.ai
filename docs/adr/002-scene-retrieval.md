# Scene retrieval

Keep the local Flask app and load a compact keyword index per catalog snapshot. Manual queries require every substring. Vision descriptions can include incidental colors and materials, so visual mode ranks hits by inverse document frequency and requires at least one term outside the modifier list. These are suggestions, never verified product identities. Only catalog rows determine prices.

The curated tour works offline. Uploaded video frames stay local until a user explicitly submits the canvas preview to the existing bounded vision endpoint. Session state disappears on reload. The index trades memory per worker for simple deployment without a database. Reassess if catalog updates become frequent. Revert visual mode to the manual route to disable approximate matching.
