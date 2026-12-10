// ============================================================================
// Switch Overlay
// ============================================================================
//
// Switches the overlay between places as the page or story changes: shows a
// place's comments, or hides the bar where there is none. The overlay starts
// asynchronously, so an early switch can still be waiting when a later one
// arrives; only the latest switch takes effect, so a page that redirects as
// it loads never ends up showing the comments of the page it left.

/**
 * Builds the function that switches the overlay to a place, or hides it.
 *
 * @param overlay - `start()`, starting the overlay once; `show(address, fields)`, showing an address; and `hide()`, hiding the bar
 * @returns A function taking `{ address, fields }`, or null to hide the bar
 */
export function overlaySwitcher({ start, show, hide }) {
  let latest = 0;
  return async (place) => {
    const turn = ++latest;
    if (!place) {
      hide();
      return;
    }
    await start();
    if (turn !== latest) return;
    await show(place.address, place.fields ?? {});
  };
}
