"use client";

import BirthdayToggle, { isBirthdayVisible } from './BirthdayToggle';
import ValentineToggle, { isValentineVisible } from './ValentinesToggle';
import DogDayToggle, { isDogDayVisible } from './DogDayToggle';
import HalloweenToggle, { isHalloweenVisible } from './HalloweenToggle';
import ChristmasToggle, { isChristmasVisible } from './ChristmasToggle';
import { useEffect, useLayoutEffect, useState } from 'react';

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

const toggles = [
  { Component: BirthdayToggle, isVisible: isBirthdayVisible },
  { Component: ValentineToggle, isVisible: isValentineVisible },
  { Component: DogDayToggle, isVisible: isDogDayVisible },
  { Component: HalloweenToggle, isVisible: isHalloweenVisible },
  { Component: ChristmasToggle, isVisible: isChristmasVisible },
];

const baseRightOffset = 4.5;
const spacing = 3;

const SeasonalToggleManager = () => {
  // Date-gated buttons cannot render during static-export SSR (the
  // build date is not the visit date), so mount them in a layout
  // effect before paint. CRA rendered them on first client render.
  const [mounted, setMounted] = useState(false);
  useIsomorphicLayoutEffect(() => {
    setMounted(true);
  }, []);
  const visibleToggles = toggles.filter(t => t.isVisible());
  if (!mounted) return null;

  return (
    <>
      {visibleToggles.map(({ Component }, index) => (
        <Component key={index} rightOffset={baseRightOffset + index * spacing} />
      ))}
    </>
  );
};

export default SeasonalToggleManager;
