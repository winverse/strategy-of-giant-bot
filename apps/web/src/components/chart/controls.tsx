'use client';

import { createContext, useContext, useEffect } from 'react';

// What the enlarged view's buttons drive: the chart inside registers these
export type ViewControls = {
  reset: () => void;
  zoom: (factor: number) => void;
};

export const ControlsContext = createContext<
  ((controls: ViewControls | null) => void) | null
>(null);

// Called by a chart inside the enlarged view to hand its controls up
export const useRegisterControls = (controls: ViewControls | null) => {
  const register = useContext(ControlsContext);

  useEffect(() => {
    if (!register || !controls) return;
    register(controls);
    return () => register(null);
  }, [register, controls]);
};
