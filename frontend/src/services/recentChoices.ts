import { themes, type TextBox } from "../model.ts";
import { textFonts } from "../textDecorations.ts";
import { activeProfile, deviceKey } from "./deviceScope.ts";

export type RecentChoices = {
  activityDuration: number;
  activityColor: string;
  textFont: TextBox["font"];
};
const defaults: RecentChoices = {
  activityDuration: 60,
  activityColor: themes[0].palette[0],
  textFont: "Caveat",
};
function validChoices(value: unknown, fallback = defaults): RecentChoices {
  const source =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  return {
    activityDuration:
      typeof source.activityDuration === "number" &&
      Number.isInteger(source.activityDuration) &&
      source.activityDuration >= 15 &&
      source.activityDuration <= 1425 &&
      source.activityDuration % 15 === 0
        ? source.activityDuration
        : fallback.activityDuration,
    activityColor:
      typeof source.activityColor === "string" &&
      /^#[a-f\d]{6}$/i.test(source.activityColor)
        ? source.activityColor.toLowerCase()
        : fallback.activityColor,
    textFont: textFonts.some((option) => option.font === source.textFont)
      ? (source.textFont as TextBox["font"])
      : fallback.textFont,
  };
}
export function readRecentChoices(profile = activeProfile()): RecentChoices {
  try {
    return validChoices(
      JSON.parse(
        localStorage.getItem(deviceKey("mochiplan-recent-choices", profile)) ||
          "{}",
      ),
    );
  } catch {
    return { ...defaults };
  }
}
export function rememberRecentChoices(
  patch: Partial<RecentChoices>,
  profile = activeProfile(),
) {
  const next = validChoices(patch, readRecentChoices(profile));
  try {
    localStorage.setItem(
      deviceKey("mochiplan-recent-choices", profile),
      JSON.stringify(next),
    );
  } catch {}
}

// New activities use quarter-hour controls; shorten a late slot to fit today.
export function recentActivityEnd(start: number, duration: number) {
  return Math.min(23 * 60 + 45, start + duration);
}
