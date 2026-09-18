"use client";

import { useMemo, useState, type CSSProperties } from "react";

import { Button, Label } from "@/design-system";
import {
  formatOklch,
  hexToOklch,
  oklchToHex,
  type Oklch,
} from "@/design-system/playground/color";

const STOPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;
const PLUM_STOPS = [
  50, 100, 200, 300, 400, 500, 600, 700, 800, 850, 900, 950,
] as const;

type RampName = "plum" | "mist" | "lime" | "olive" | "neutral" | "danger";

type RampConfig = {
  /** Brand color this ramp is built around; the anchor stop renders it exactly. */
  anchorHex: string;
  anchorStop: number;
  /** Locked anchors are the core brand colors and cannot be retinted here. */
  locked: boolean;
  lightest: number;
  darkest: number;
  edgeChroma: number;
  /** 0 = linear steps, 1 = full cosine easing, which tightens both extremes. */
  compression: number;
  /** >1 pulls the stops on each side toward the anchor, tightening state steps. */
  lightFalloff: number;
  darkFalloff: number;
  hueDrift: number;
};

const INITIAL_RAMPS: Record<RampName, RampConfig> = {
  plum: {
    anchorHex: "#5E2355",
    anchorStop: 700,
    locked: true,
    lightest: 1,
    darkest: 0.17,
    edgeChroma: 0.076,
    compression: 0,
    lightFalloff: 1.05,
    darkFalloff: 2.35,
    hueDrift: 40,
  },
  mist: {
    anchorHex: "#DEEDF2",
    anchorStop: 200,
    locked: true,
    lightest: 0.99,
    darkest: 0.315,
    edgeChroma: 0.008,
    compression: 1,
    lightFalloff: 2.6,
    darkFalloff: 1.85,
    hueDrift: 40,
  },
  lime: {
    anchorHex: "#F1FEBA",
    anchorStop: 200,
    locked: true,
    lightest: 1,
    darkest: 0.3,
    edgeChroma: 0.012,
    compression: 0,
    lightFalloff: 1.45,
    darkFalloff: 1.05,
    hueDrift: 40,
  },
  olive: {
    anchorHex: "#094E26",
    anchorStop: 700,
    locked: false,
    lightest: 0.97,
    darkest: 0.2,
    edgeChroma: 0.02,
    compression: 0.72,
    lightFalloff: 1,
    darkFalloff: 2,
    hueDrift: 4,
  },
  neutral: {
    anchorHex: "#2D2D2D",
    anchorStop: 800,
    locked: false,
    lightest: 0.99,
    darkest: 0.16,
    edgeChroma: 0,
    compression: 0.72,
    lightFalloff: 1,
    darkFalloff: 1.6,
    hueDrift: 0,
  },
  danger: {
    anchorHex: "#E7000B",
    anchorStop: 500,
    locked: false,
    lightest: 1,
    darkest: 0.265,
    edgeChroma: 0.094,
    compression: 1,
    lightFalloff: 1.6,
    darkFalloff: 1.85,
    hueDrift: 6,
  },
};

type StateStops = {
  primary: number;
  primaryHover: number;
  primaryPressed: number;
  secondary: number;
  secondaryHover: number;
  cardHover: number;
};

const INITIAL_STATES: StateStops = {
  primary: 700,
  primaryHover: 800,
  primaryPressed: 850,
  secondary: 400,
  secondaryHover: 500,
  cardHover: 50,
};

/** Plum and mist carry the interaction and surface steps, so both get an 850. */
function stopsFor(name: RampName): readonly number[] {
  return name === "plum" || name === "mist" ? PLUM_STOPS : STOPS;
}

function position(stop: number) {
  return Math.min(1, Math.max(0, (stop - 50) / 900));
}

/** Blends linear spacing with cosine easing so the lightest and darkest stops crowd together. */
function ease(value: number, compression: number) {
  const cosine = (1 - Math.cos(Math.PI * value)) / 2;
  return value * (1 - compression) + cosine * compression;
}

function generateRamp(name: RampName, config: RampConfig) {
  const anchor = hexToOklch(config.anchorHex);
  const anchorPosition = position(config.anchorStop);
  const anchorEased = ease(anchorPosition, config.compression);

  const entries = stopsFor(name).map((stop) => {
    if (stop === config.anchorStop) {
      return [stop, anchor] as const;
    }

    const eased = ease(position(stop), config.compression);
    const lighterSide = eased <= anchorEased;

    const span = lighterSide
      ? anchorEased === 0
        ? 1
        : 1 - eased / anchorEased
      : anchorEased === 1
        ? 1
        : (eased - anchorEased) / (1 - anchorEased);
    const falloff = lighterSide ? config.lightFalloff : config.darkFalloff;
    const towardAnchor = lighterSide
      ? 1 - Math.pow(span, falloff)
      : Math.pow(span, falloff);

    const edge = lighterSide ? config.lightest : config.darkest;
    const lightness = lighterSide
      ? edge + (anchor.l - edge) * towardAnchor
      : anchor.l + (edge - anchor.l) * towardAnchor;

    const chroma = lighterSide
      ? config.edgeChroma + (anchor.c - config.edgeChroma) * towardAnchor
      : anchor.c + (config.edgeChroma - anchor.c) * towardAnchor;

    const hue =
      anchor.h + config.hueDrift * (position(stop) - anchorPosition);

    return [stop, { l: lightness, c: Math.max(0, chroma), h: hue }] as const;
  });

  return Object.fromEntries(entries) as Record<number, Oklch>;
}

function RangeControl({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="flex flex-col gap-2">
      <span className="flex justify-between gap-4">
        <span>{label}</span>
        <output className="type-label-small text-muted-foreground">
          {value}
        </output>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="accent-primary"
      />
    </label>
  );
}

function StopSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: number;
  options: readonly number[];
  onChange: (value: number) => void;
}) {
  return (
    <label className="flex flex-col gap-2">
      <span>{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-control-compact rounded-lg border border-input bg-card px-2"
      >
        {options.map((stop) => (
          <option key={stop} value={stop}>
            {stop}
          </option>
        ))}
      </select>
    </label>
  );
}

export function RampLab() {
  const [activeRamp, setActiveRamp] = useState<RampName>("plum");
  const [ramps, setRamps] = useState(INITIAL_RAMPS);
  const [states, setStates] = useState(INITIAL_STATES);
  const [copied, setCopied] = useState<"json" | "css" | null>(null);

  const generated = useMemo(
    () =>
      Object.fromEntries(
        (Object.keys(ramps) as RampName[]).map((name) => [
          name,
          generateRamp(name, ramps[name]),
        ]),
      ) as Record<RampName, Record<number, Oklch>>,
    [ramps],
  );

  const previewStyle = useMemo(() => {
    const style: CSSProperties & Record<`--${string}`, string> = {};

    for (const [name, colors] of Object.entries(generated)) {
      for (const [stop, color] of Object.entries(colors)) {
        style[`--palette-${name}-${stop}`] = formatOklch(color);
      }
    }

    style["--background"] = `var(--palette-mist-${ramps.mist.anchorStop})`;
    style["--accent"] = `var(--palette-lime-${ramps.lime.anchorStop})`;
    style["--primary"] = `var(--palette-plum-${states.primary})`;
    style["--primary-hover"] = `var(--palette-plum-${states.primaryHover})`;
    style["--primary-pressed"] = `var(--palette-plum-${states.primaryPressed})`;
    style["--secondary"] = `var(--palette-mist-${states.secondary})`;
    style["--secondary-hover"] = `var(--palette-mist-${states.secondaryHover})`;
    style["--card-hover"] = `var(--palette-mist-${states.cardHover})`;

    return style;
  }, [generated, ramps, states]);

  const exportJson = useMemo(() => {
    const hexRamps = Object.fromEntries(
      (Object.keys(generated) as RampName[]).map((name) => [
        name,
        Object.fromEntries(
          Object.entries(generated[name]).map(([stop, color]) => [
            stop,
            oklchToHex(color),
          ]),
        ),
      ]),
    );

    return JSON.stringify(
      {
        model: "oklch-anchored-cosine-compression",
        anchors: Object.fromEntries(
          (Object.keys(ramps) as RampName[]).map((name) => [
            name,
            { hex: ramps[name].anchorHex, stop: ramps[name].anchorStop },
          ]),
        ),
        ramps,
        stateStops: states,
        hex: hexRamps,
      },
      null,
      2,
    );
  }, [generated, ramps, states]);

  const exportCss = useMemo(() => {
    const lines = [":root {"];

    for (const name of Object.keys(generated) as RampName[]) {
      for (const [stop, color] of Object.entries(generated[name])) {
        lines.push(
          `  --palette-${name}-${stop}: ${formatOklch(color)}; /* ${oklchToHex(color)} */`,
        );
      }
      lines.push("");
    }

    lines.push(`  --background: var(--palette-mist-${ramps.mist.anchorStop});`);
    lines.push(`  --accent: var(--palette-lime-${ramps.lime.anchorStop});`);
    lines.push(`  --primary: var(--palette-plum-${states.primary});`);
    lines.push(`  --primary-hover: var(--palette-plum-${states.primaryHover});`);
    lines.push(
      `  --primary-pressed: var(--palette-plum-${states.primaryPressed});`,
    );
    lines.push(`  --secondary: var(--palette-mist-${states.secondary});`);
    lines.push(
      `  --secondary-hover: var(--palette-mist-${states.secondaryHover});`,
    );
    lines.push(`  --card-hover: var(--palette-mist-${states.cardHover});`);
    lines.push("}");

    return lines.join("\n");
  }, [generated, ramps, states]);

  type NumericKey = {
    [K in keyof RampConfig]: RampConfig[K] extends number ? K : never;
  }[keyof RampConfig];

  function updateRamp(property: NumericKey, value: number) {
    setRamps((current) => ({
      ...current,
      [activeRamp]: { ...current[activeRamp], [property]: value },
    }));
  }

  async function copy(kind: "json" | "css") {
    await navigator.clipboard.writeText(
      kind === "json" ? exportJson : exportCss,
    );
    setCopied(kind);
    window.setTimeout(() => setCopied(null), 1500);
  }

  const config = ramps[activeRamp];
  const activeColors = generated[activeRamp];
  const anchorDrift = (() => {
    const target = config.anchorHex.toLowerCase();
    const rendered = oklchToHex(hexToOklch(config.anchorHex)).toLowerCase();
    return target === rendered ? null : rendered;
  })();

  return (
    <section
      style={previewStyle}
      className="flex flex-col gap-6 rounded-xl bg-card p-4 ring-1 ring-border md:p-6"
    >
      <header className="flex flex-col gap-2">
        <p className="type-label-small text-muted-foreground">Temporary tool</p>
        <h2 className="type-heading-medium">Parametric color ramp lab</h2>
        <p className="max-w-3xl text-muted-foreground">
          Each ramp is built around a pinned anchor color, so that stop always
          renders the exact brand value and the rest of the scale is derived
          from it. Compression blends linear steps with cosine easing so the
          lightest and darkest stops crowd together; falloff pulls the stops on
          each side toward the anchor, which is how you tighten the gap between
          a base color and its hover and pressed steps.
        </p>
        <p className="max-w-3xl text-muted-foreground">
          Locked anchors: plum {ramps.plum.anchorHex} (primary), mist{" "}
          {ramps.mist.anchorHex} (background), lime {ramps.lime.anchorHex}{" "}
          (accent).
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <div className="flex flex-wrap gap-2">
            {(Object.keys(ramps) as RampName[]).map((name) => (
              <Button
                key={name}
                size="compact"
                variant={activeRamp === name ? "default" : "outline"}
                onClick={() => setActiveRamp(name)}
                className="capitalize"
              >
                {name}
              </Button>
            ))}
          </div>

          <div className="grid grid-cols-6 gap-2 md:grid-cols-12">
            {Object.entries(activeColors).map(([stop, color]) => {
              const isAnchor = Number(stop) === config.anchorStop;

              return (
                <div key={stop} className="flex min-w-0 flex-col gap-2">
                  <div
                    className={
                      isAnchor
                        ? "h-20 rounded-lg ring-2 ring-foreground"
                        : "h-20 rounded-lg ring-1 ring-border"
                    }
                    style={{ backgroundColor: formatOklch(color) }}
                  />
                  <span className="type-label-small text-muted-foreground">
                    {isAnchor ? `${stop} ★` : stop}
                  </span>
                  <span className="type-label-small text-muted-foreground">
                    {oklchToHex(color)}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="grid gap-4 rounded-xl bg-background p-4 md:grid-cols-3">
            <div className="flex flex-col gap-2">
              <span className="type-label-small text-muted-foreground">
                Primary
              </span>
              <div className="h-control rounded-full bg-primary" />
            </div>
            <div className="flex flex-col gap-2">
              <span className="type-label-small text-muted-foreground">
                Hover
              </span>
              <div className="h-control rounded-full bg-primary-hover" />
            </div>
            <div className="flex flex-col gap-2">
              <span className="type-label-small text-muted-foreground">
                Pressed
              </span>
              <div className="h-control rounded-full bg-primary-pressed" />
            </div>
            <Button>Hover me</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="overlay">Overlay</Button>
          </div>
        </div>

        <aside className="flex flex-col gap-4">
          <h3 className="font-medium capitalize">{activeRamp} parameters</h3>
          <div className="flex flex-col gap-2 rounded-lg bg-background p-4">
            <span className="type-label-small text-muted-foreground">
              Anchor
            </span>
            <div className="flex items-center gap-2">
              <span
                className="size-8 shrink-0 rounded-sm ring-1 ring-border"
                style={{ backgroundColor: config.anchorHex }}
              />
              <input
                type="color"
                value={config.anchorHex}
                disabled={config.locked}
                onChange={(event) =>
                  setRamps((current) => ({
                    ...current,
                    [activeRamp]: {
                      ...current[activeRamp],
                      anchorHex: event.target.value.toUpperCase(),
                    },
                  }))
                }
                className="h-8 w-16 rounded-sm border border-input bg-card disabled:cursor-not-allowed"
                aria-label="Anchor color"
              />
              <span className="type-label-small text-muted-foreground">
                {config.anchorHex}
                {config.locked ? " · locked" : ""}
              </span>
            </div>
            {anchorDrift && (
              <span className="type-label-small text-muted-foreground">
                Renders as {anchorDrift} after sRGB rounding.
              </span>
            )}
          </div>
          <StopSelect
            label="Anchor stop"
            value={config.anchorStop}
            options={stopsFor(activeRamp)}
            onChange={(value) => updateRamp("anchorStop", value)}
          />
          <RangeControl
            label="Lightest"
            value={config.lightest}
            min={0.7}
            max={1}
            step={0.005}
            onChange={(value) => updateRamp("lightest", value)}
          />
          <RangeControl
            label="Darkest"
            value={config.darkest}
            min={0.05}
            max={0.5}
            step={0.005}
            onChange={(value) => updateRamp("darkest", value)}
          />
          <RangeControl
            label="Edge chroma"
            value={config.edgeChroma}
            min={0}
            max={0.15}
            step={0.002}
            onChange={(value) => updateRamp("edgeChroma", value)}
          />
          <RangeControl
            label="End compression"
            value={config.compression}
            min={0}
            max={1}
            step={0.02}
            onChange={(value) => updateRamp("compression", value)}
          />
          <RangeControl
            label="Light falloff"
            value={config.lightFalloff}
            min={0.5}
            max={3}
            step={0.05}
            onChange={(value) => updateRamp("lightFalloff", value)}
          />
          <RangeControl
            label="Dark falloff"
            value={config.darkFalloff}
            min={0.5}
            max={3}
            step={0.05}
            onChange={(value) => updateRamp("darkFalloff", value)}
          />
          <RangeControl
            label="Hue drift"
            value={config.hueDrift}
            min={-40}
            max={40}
            step={1}
            onChange={(value) => updateRamp("hueDrift", value)}
          />
        </aside>
      </div>

      <div className="flex flex-col gap-4 border-t pt-6">
        <h3 className="font-medium">Semantic state stops</h3>
        <p className="text-muted-foreground">
          Background and accent follow their pinned anchors. Primary should sit
          on plum 600 or 700 so hover and pressed still have darker steps
          available.
        </p>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
          <StopSelect
            label="Primary"
            value={states.primary}
            options={PLUM_STOPS}
            onChange={(value) =>
              setStates((current) => ({ ...current, primary: value }))
            }
          />
          <StopSelect
            label="Primary hover"
            value={states.primaryHover}
            options={PLUM_STOPS}
            onChange={(value) =>
              setStates((current) => ({ ...current, primaryHover: value }))
            }
          />
          <StopSelect
            label="Primary pressed"
            value={states.primaryPressed}
            options={PLUM_STOPS}
            onChange={(value) =>
              setStates((current) => ({ ...current, primaryPressed: value }))
            }
          />
          <StopSelect
            label="Secondary"
            value={states.secondary}
            options={STOPS}
            onChange={(value) =>
              setStates((current) => ({ ...current, secondary: value }))
            }
          />
          <StopSelect
            label="Secondary hover"
            value={states.secondaryHover}
            options={STOPS}
            onChange={(value) =>
              setStates((current) => ({ ...current, secondaryHover: value }))
            }
          />
          <StopSelect
            label="Card hover"
            value={states.cardHover}
            options={STOPS}
            onChange={(value) =>
              setStates((current) => ({ ...current, cardHover: value }))
            }
          />
        </div>
      </div>

      <div className="flex flex-col gap-4 border-t pt-6">
        <div className="flex flex-wrap items-center gap-2">
          <Button size="compact" onClick={() => copy("json")}>
            {copied === "json" ? "Copied JSON" : "Copy parameters + colors"}
          </Button>
          <Button size="compact" variant="outline" onClick={() => copy("css")}>
            {copied === "css" ? "Copied CSS" : "Copy generated CSS"}
          </Button>
          <Button
            size="compact"
            variant="ghost"
            onClick={() => {
              setRamps(INITIAL_RAMPS);
              setStates(INITIAL_STATES);
            }}
          >
            Reset
          </Button>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="ramp-export">Share this JSON with me</Label>
          <textarea
            id="ramp-export"
            readOnly
            value={exportJson}
            rows={12}
            className="w-full rounded-lg border border-input bg-background p-4 font-mono text-xs"
            onFocus={(event) => event.currentTarget.select()}
          />
        </div>
      </div>
    </section>
  );
}
