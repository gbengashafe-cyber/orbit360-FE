import { useRef } from 'react';

// Inside a ⋯ menu, the item disappears with the menu, so focus goes back to the button that opened it.
const returnTarget = (element) => {
  const menu = element?.closest?.('[role=menu]');
  return menu ? document.getElementById(menu.getAttribute('aria-labelledby')) : element;
};

/**
 * Returns focus to whatever opened a dialog or sheet when it closes. Radix only does this for its own Trigger, and most of
 * ours are opened from state (a table row, a menu item), which left keyboard users at the top of the page.
 */
export function useReturnFocus({ onOpenAutoFocus, onCloseAutoFocus } = {}) {
  const openedFrom = useRef(null);

  return {
    onOpenAutoFocus: (event) => {
      openedFrom.current = returnTarget(document.activeElement);
      onOpenAutoFocus?.(event);
    },
    onCloseAutoFocus: (event) => {
      onCloseAutoFocus?.(event);
      const target = openedFrom.current;
      if (event.defaultPrevented || !target?.isConnected || target === document.body) return;
      event.preventDefault();
      target.focus();
    },
  };
}
