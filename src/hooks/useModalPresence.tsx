import { createContext, useEffect, useState } from "react";
import { Menus } from "../context/MorseContext";

// Long enough for the closing fade, short enough to feel instant
export const modalExitMs = 120;

// The menu whose modal is on screen. It stays a moment after the menu
// closes, so the modal can fade out rather than vanish.
export function useModalPresence(menu: Menus) {
  const [lingering, setLingering] = useState(menu);

  useEffect(() => {
    if (menu !== Menus.None) {
      setLingering(menu);
      return;
    }

    const timer = window.setTimeout(() => setLingering(Menus.None), modalExitMs);
    return () => window.clearTimeout(timer);
  }, [menu]);

  return {
    shownMenu: menu !== Menus.None ? menu : lingering,
    closing: menu === Menus.None && lingering !== Menus.None,
  };
}

// The menu being shown, for modals still on screen while they fade out
export const ShownMenuContext = createContext<Menus>(Menus.None);
