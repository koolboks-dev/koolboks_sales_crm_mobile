import React from "react";
import Svg from "react-native-svg";
import {
  Circle,
  Defs,
  Ellipse,
  Path,
  RadialGradient,
  Stop,
  useIllColor,
} from "./svg";

/**
 * The web's frame for every Koolboks illustration (components/illustrations/Illustration):
 * a 200×160 canvas with the same backdrop disc, floor shadow and sparkles, so the set reads as
 * one family. The files beside this one are the web's artwork, drawn with react-native-svg.
 */
export interface IllustrationProps {
  /** Rendered width; height follows the 5:4 ratio. */
  size?: number;
  /** Read out by screen readers; omit for decoration. */
  title?: string;
  className?: string;
}

export const Illustration: React.FC<
  IllustrationProps & { children: React.ReactNode }
> = ({ size = 200, title, children }) => {
  const surface = useIllColor("ill-surface");
  return (
    <Svg
      viewBox="0 0 200 160"
      width={size}
      height={(size * 160) / 200}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      accessible={Boolean(title)}
      accessibilityLabel={title}
      accessibilityRole={title ? "image" : undefined}
    >
      <Defs>
        <RadialGradient id="ill-glow" cx="0.35" cy="0.3" r="0.8">
          <Stop offset="0" stopColor={surface} stopOpacity="0.55" />
          <Stop offset="1" stopColor={surface} stopOpacity="0" />
        </RadialGradient>
      </Defs>
      {/* Backdrop */}
      <Circle cx="100" cy="76" r="62" fill="var(--ill-bg)" />
      <Circle cx="100" cy="76" r="62" fill="url(#ill-glow)" />
      {/* Floor shadow */}
      <Ellipse
        cx="100"
        cy="142"
        rx="56"
        ry="5"
        fill="var(--ill-ink)"
        opacity="0.08"
      />
      {children}
      {/* Sparkles */}
      <Sparkle x={38} y={34} s={5} />
      <Sparkle x={166} y={52} s={4} />
      <Circle cx="160" cy="24" r="2.5" fill="var(--ill-accent)" opacity="0.6" />
      <Circle cx="30" cy="110" r="2" fill="var(--ill-ink)" opacity="0.25" />
      <Circle cx="174" cy="118" r="3" fill="var(--ill-accent-soft)" />
    </Svg>
  );
};

export const Sparkle: React.FC<{ x: number; y: number; s: number }> = ({
  x,
  y,
  s,
}) => (
  <Path
    d={`M${x} ${y - s} Q${x} ${y} ${x + s} ${y} Q${x} ${y} ${x} ${y + s} Q${x} ${y} ${x - s} ${y} Q${x} ${y} ${x} ${y - s}Z`}
    fill="var(--ill-accent)"
  />
);

/** Common stroke props for outlines. */
export const ink = { stroke: "var(--ill-ink)", strokeWidth: 2.5 } as const;
