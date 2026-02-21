// ── Tool: get_current_time ───────────────────────────────────────
// Returns the current date/time with timezone info.

import type { ChatCompletionTool } from "groq-sdk/resources/chat/completions.js";

/** OpenAI-compatible tool definition for get_current_time */
export const definition: ChatCompletionTool = {
  type: "function",
  function: {
    name: "get_current_time",
    description:
      "Returns the current date and time with timezone. Use this whenever the user asks about the current time, date, or day of the week.",
    parameters: {
      type: "object",
      properties: {
        timezone: {
          type: "string",
          description:
            'IANA timezone string (e.g. "America/Chicago"). Defaults to the system timezone if omitted.',
        },
      },
      required: [],
    },
  },
};

/** Execute the tool and return a string result */
export function execute(input: { timezone?: string }): string {
  const now = new Date();

  const options: Intl.DateTimeFormatOptions = {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZoneName: "short",
  };

  if (input.timezone) {
    try {
      options.timeZone = input.timezone;
    } catch {
      return `Error: Invalid timezone "${input.timezone}". Use IANA format like "America/Chicago".`;
    }
  }

  const formatted = new Intl.DateTimeFormat("en-US", options).format(now);
  return `Current time: ${formatted}`;
}
