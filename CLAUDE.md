Instructions for Claude

- This upload likely does not contain every file in the project. The missing files are irrelevant by default.
- If you think you need a missing file, tell the user and request it.
- Do not write comments in your code.
- Before changing or adding anything, read DESIGN.md and follow it. Update it when a rule changes.

@DESIGN.md

## Progress updates

- While doing a task, send a progress update at natural breaks between stages, roughly every 3–5 minutes. Do not stop work to send one.
- Format: `NN% ::: Current stage` on one line, then the main remaining tasks on the next line. Use 1–3 lines in total.
- Keep the current stage to a few words (for example, "Implementing work tracker changes").
- Base the percentage on finished milestones, not elapsed time. A rough estimate is enough.
- Use text only. Do not add a progress panel.
- Finishing the task matters more than sending updates. Keep updates short to save tokens.

## Read confirmation

- When you read this file, reply with this line before doing any other work: `Claude.MD read, changes applied successfully.`
- Only write the line as-is after you have actually read this file. Do not claim changes were applied unless you have applied them.