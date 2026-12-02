const paths = {
  book: '<path d="M12 5.5C9.4 3.8 6.4 3.5 3 4.4v14c3.4-.9 6.4-.5 9 1.2 2.6-1.7 5.6-2.1 9-1.2v-14c-3.4-.9-6.4-.6-9 1.1Z"/><path d="M12 5.5v14"/>',
  shuffle: '<path d="M3 6h2.5c4.5 0 7 12 11.5 12h4m-3-3 3 3-3 3M3 18h2.5c1.6 0 2.9-1.4 4.2-3.6m4.7-6.8C15.3 6.5 16.1 6 17 6h4m-3-3 3 3-3 3"/>',
  layers: '<path d="m3 8 9-5 9 5-9 5-9-5Zm0 4 9 5 9-5M3 16l9 5 9-5"/>',
  flag: '<path d="M5 21V4m0 1c5-4 9 4 15 0v10c-6 4-10-4-15 0"/>',
  pencil: '<path d="m14.1 5 4.9 4.9M4 20l5.2-1.2L20 8a2.1 2.1 0 0 0 0-3l-1-1a2.1 2.1 0 0 0-3 0L5.2 14.8 4 20Z"/>',
  settings: '<path d="M3 6h7m5 0h6M3 12h2m5 0h11M3 18h10m5 0h3"/><circle cx="12.5" cy="6" r="2.5"/><circle cx="7.5" cy="12" r="2.5"/><circle cx="15.5" cy="18" r="2.5"/>',
  steps: '<path d="M3 18h6v-5h6V8h6M3 21h18"/>',
  distance: '<path d="m3 14 11-11 7 7-11 11-7-7Zm9-8 3 3M9 9l2 2m-5 1 3 3"/>',
  route: '<circle cx="5" cy="6" r="2.4"/><circle cx="19" cy="18" r="2.4"/><path d="M7.5 6H16a3 3 0 0 1 0 6H8a3 3 0 0 0 0 6h8.5"/>',
  list: '<path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4" cy="6" r=".7"/><circle cx="4" cy="12" r=".7"/><circle cx="4" cy="18" r=".7"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  play: '<path d="m7 4 13 8-13 8V4Z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M8 5v14m8-14v14" stroke-width="4"/>',
  previous: '<path d="m15 6-6 6 6 6"/>', next: '<path d="m9 6 6 6-6 6"/>',
  check: '<path d="m5 12 4.5 4.5L19 7"/>',
  reset: '<path d="M4 11a8 8 0 1 1 2 6m-2-6V5m0 6h6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
};

export function icon(name) {
  return '<svg class="icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + (paths[name] || '') + '</svg>';
}

export function mountIcons(root = document) {
  for (const placeholder of root.querySelectorAll('i[data-icon]')) {
    placeholder.outerHTML = icon(placeholder.dataset.icon);
  }
}
