"use client";

import { SKIES, skyChoice, soundOn } from "@/lib/settings";

/** Colour of the northern lights, and the sound switch. */
export default function Settings() {
  const sky = skyChoice.use();
  const sound = soundOn.use();

  return (
    <div className="flex items-center gap-3">
      <div role="group" aria-label="Colour of the northern lights" className="flex">
        {SKIES.map(({ name, light }, i) => (
          <button
            key={name}
            type="button"
            className="swatch"
            aria-label={name}
            aria-pressed={sky === i}
            onClick={() => skyChoice.set(i)}
          >
            <span style={{ background: light }} />
          </button>
        ))}
      </div>
      <button
        type="button"
        className="link"
        onClick={() => soundOn.set(!sound)}
      >
        Sound {sound ? "on" : "off"}
      </button>
    </div>
  );
}
