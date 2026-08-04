import { describe, expect, it } from "vitest";
import { mkdtempSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import {
  getTelegramField,
  getTelegramMethod,
  isUrl,
  parseMediaMarkers,
  validateSource,
  type MediaMarker,
} from "../media-parser.js";

describe("parseMediaMarkers", () => {
  it("returns no markers for plain text", () => {
    const { markers, cleanText } = parseMediaMarkers("just a normal reply");
    expect(markers).toEqual([]);
    expect(cleanText).toBe("just a normal reply");
  });

  it("extracts a single marker and strips it from the text", () => {
    const { markers, cleanText } = parseMediaMarkers("here you go [IMAGE:/tmp/a.png]");
    expect(markers).toHaveLength(1);
    expect(markers[0].type).toBe("IMAGE");
    expect(markers[0].source).toBe("/tmp/a.png");
    expect(cleanText).toBe("here you go");
  });

  it("trims whitespace inside the marker source", () => {
    const { markers } = parseMediaMarkers("[VOICE:  /tmp/note.ogg  ]");
    expect(markers[0].source).toBe("/tmp/note.ogg");
  });

  it("extracts multiple markers of different types", () => {
    const { markers, cleanText } = parseMediaMarkers(
      "report [DOCUMENT:/tmp/r.pdf] and clip [VIDEO:https://x.test/v.mp4]",
    );
    expect(markers.map((m) => m.type)).toEqual(["DOCUMENT", "VIDEO"]);
    expect(markers.map((m) => m.source)).toEqual(["/tmp/r.pdf", "https://x.test/v.mp4"]);
    expect(cleanText).toBe("report  and clip");
  });

  it("sets remainingText to the fully cleaned text on every marker", () => {
    const { markers, cleanText } = parseMediaMarkers("a [AUDIO:/tmp/1.mp3] b [AUDIO:/tmp/2.mp3]");
    expect(markers).toHaveLength(2);
    for (const marker of markers) {
      expect(marker.remainingText).toBe(cleanText);
    }
  });

  it("ignores unknown marker types", () => {
    const { markers, cleanText } = parseMediaMarkers("[STICKER:/tmp/s.webp]");
    expect(markers).toEqual([]);
    expect(cleanText).toBe("[STICKER:/tmp/s.webp]");
  });
});

describe("isUrl", () => {
  it.each([
    ["https://example.com/a.png", true],
    ["http://example.com/a.png", true],
    ["/tmp/a.png", false],
    ["ftp://example.com/a.png", false],
    ["example.com/a.png", false],
  ])("isUrl(%s) === %s", (source, expected) => {
    expect(isUrl(source as string)).toBe(expected);
  });
});

describe("validateSource", () => {
  it("accepts any URL without touching the filesystem", () => {
    expect(validateSource("https://example.com/missing.png")).toBe(true);
  });

  it("accepts an existing local file", () => {
    const dir = mkdtempSync(join(tmpdir(), "zgc-media-"));
    const file = join(dir, "exists.txt");
    writeFileSync(file, "hi");
    expect(validateSource(file)).toBe(true);
  });

  it("rejects a missing local file", () => {
    expect(validateSource(join(tmpdir(), "zgc-does-not-exist-12345.txt"))).toBe(false);
  });
});

describe("telegram mapping", () => {
  const cases: [MediaMarker["type"], string, string][] = [
    ["IMAGE", "sendPhoto", "photo"],
    ["DOCUMENT", "sendDocument", "document"],
    ["VIDEO", "sendVideo", "video"],
    ["AUDIO", "sendAudio", "audio"],
    ["VOICE", "sendVoice", "voice"],
  ];

  it.each(cases)("maps %s to %s/%s", (type, method, field) => {
    expect(getTelegramMethod(type)).toBe(method);
    expect(getTelegramField(type)).toBe(field);
  });

  it("falls back to a plain message for unknown types", () => {
    const unknown = "STICKER" as MediaMarker["type"];
    expect(getTelegramMethod(unknown)).toBe("sendMessage");
    expect(getTelegramField(unknown)).toBe("text");
  });
});
