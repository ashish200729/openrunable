/** Overview and detail share one scrolling pane, so each page brings itself to the top when it opens. */
export function scrollToTop(page: HTMLElement | null) {
  page?.scrollIntoView?.({ block: 'start' });
}

export function reveal(cardId: string) {
  document.getElementById(cardId)?.scrollIntoView?.({ block: 'nearest' });
}
