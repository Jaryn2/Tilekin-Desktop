import React from "react";
import { Pin, PinOff } from "lucide-react";
import examples from "./examples.json";
import { settings, usePref } from "./studio";
import "./evidence.css";
const sprite = new URL("./examples.png", import.meta.url).href;
const runtime: Record<string, string[]> = {
  movement: ["Walk at 0.2×", "Run at 3×"],
  friction: ["Slide", "Grip"],
  footprints: ["No tracks", "Show tracks"],
  ripples: ["Still", "Water rings"],
  oneWay: ["Solid floor", "Jump through"],
  destructible: ["Unbreakable", "Can break"],
  damageStages: ["One hit", "Eight hits"],
  damage: ["No damage", "Lose 100 HP"],
};
const conditions: Record<string, string> = {
  roots: "Use a thin ledge with open space below.",
  vines: "Use a thin ledge with open space below.",
  rungGap: "Turn on Ladder to see the rungs.",
  depth: "Use Highlights, Snow or Moss to see the depth.",
  replace: "Choose the two inks below.",
  tolerance: "Enable Replace ink to match nearby shades.",
  wind: "Play two or more frames with rain or particles.",
  density: "Choose an atmosphere first.",
  damageStages: "Enable Destructible, then hit a block in Playtest.",
  border: "Pair with Strength to show a border.",
  mix: "Pair with Border width to show the second material.",
};
export function Evidence({
  page,
  active,
  pin,
  hold,
}: {
  page: string;
  active: string;
  pin: string;
  hold: (v: string) => void;
}) {
  const [visible, set] = usePref("examples", true);
  const fields = settings[page];
  const [id, title] = fields.find(([k]) => k === (pin || active)) ?? fields[0];
  const [row, low, high] = examples[id as keyof typeof examples],
    game = runtime[id];
  return (
    <div className="example">
      <div className="bar">
        <button
          className="exampleTitle"
          aria-expanded={visible}
          onClick={() => set(!visible)}
        >
          {visible ? title : "Show setting previews"}
        </button>
        {visible && (
          <button
            aria-label="Pin example"
            title={
              pin ? "Follow the focused control" : "Keep this example visible"
            }
            aria-pressed={!!pin}
            onClick={() => hold(pin ? "" : id)}
          >
            {pin ? <PinOff /> : <Pin />}
          </button>
        )}
      </div>
      {visible && (
        <>
          <div className="compare">
            {[low, high].map((v, i) => (
              <div key={v}>
                {game ? (
                  <span className="ruleSample">{game[i]}</span>
                ) : (
                  <span
                    className="tileSample"
                    style={{
                      backgroundImage: "url(" + sprite + ")",
                      backgroundPosition:
                        (i ? 100 : 0) +
                        "% " +
                        (100 * row) / (Object.keys(examples).length - 1) +
                        "%",
                    }}
                  />
                )}
                <small>
                  {low === 0 && high === 1 ? (i ? "On" : "Off") : v}
                </small>
              </div>
            ))}
          </div>
          <small>
            {conditions[id] ??
              (game
                ? "Try this in Playtest."
                : page === "Variations"
                  ? "Sample map · colors show different fills."
                  : page === "Shape"
                    ? "Sample ledges · use Platformer to apply."
                    : "Sample tiles · hover or focus a setting.")}
          </small>
        </>
      )}
    </div>
  );
}
