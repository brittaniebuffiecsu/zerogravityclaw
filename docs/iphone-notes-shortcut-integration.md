# iPhone Shortcut: Send Notes to ZGC in One Tap

This Shortcut sends text from iPhone Notes directly into ZGC tasks.

## iPhone App URL
- Mobile app page: `/iphone.html`
- Example local URL: `http://<your-mac-lan-ip>:3333/iphone.html`
- Install path: open in Safari -> Share -> `Add to Home Screen`

## Endpoint
- Shortcut endpoint: `/api/integrations/notes/import/shortcut`
- Full URL examples:
  - Local Wi-Fi: `http://<your-mac-lan-ip>:3333/api/integrations/notes/import/shortcut`
  - Public tunnel: `https://<your-zgc-url>/api/integrations/notes/import/shortcut`

## Shortcut Setup (iPhone)
1. Open `Shortcuts` -> `+` -> `Add Action`.
2. Add action: `Receive What's On Screen` (or `Get Clipboard`).
3. Add action: `Get Contents of URL`.
4. Configure:
- URL: `https://<your-zgc-url>/api/integrations/notes/import/shortcut`
- Method: `POST`
- Request Body: `JSON`
- JSON values:
  - `text`: magic variable from Step 2 (screen text/clipboard)
  - `priority`: `high`
  - `autoRun`: `false`
  - `tags`: `iphone,notes,inbox`
5. Add action: `Get Dictionary Value` -> key `created`.
6. Add action: `Show Result`.
7. Save as: `Send Note to ZGC`.

## Recommended JSON Payload
```json
{
  "text": "{{shortcut_text_variable}}",
  "priority": "high",
  "autoRun": false,
  "tags": "iphone,notes,inbox",
  "noteTitle": "iPhone Quick Capture",
  "folderName": "iPhone Notes"
}
```

## Accepted Payload Fields
- `text` (required): note/checklist text to parse.
- `priority`: `low | medium | high | critical`.
- `autoRun`: `true | false`.
- `autoRunLimit`: max imported tasks to run automatically.
- `tags`: comma string or JSON array.
- `noteTitle`: metadata for imported task details.
- `folderName`: metadata for imported task details.
- `maxTasks`: limit parsed items.

## Response Example
```json
{
  "ok": true,
  "source": "text_import",
  "created": 4,
  "skippedDuplicates": 1,
  "createdTaskIds": ["task-..."],
  "shortcutAccepted": true
}
```

## Quick Test
```bash
curl -X POST "http://127.0.0.1:3333/api/integrations/notes/import/shortcut" \
  -H "Content-Type: application/json" \
  -d '{
    "text": "- [ ] Call client\\n- [ ] Ship homepage",
    "priority": "high",
    "tags": "iphone,notes"
  }'
```
