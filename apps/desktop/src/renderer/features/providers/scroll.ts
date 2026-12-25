/** Overview and detail share one scrolling pane, so each page brings itself to the top when it opens. */
export function scrollToTop(page: HTMLElement | null) {
  page?.scrollIntoView?.({ block: 'start' });
}

export function reveal(page: HTMLElement | null, cardId: string) {
  page?.querySelector(`#${cardId}`)?.scrollIntoView?.({ block: 'nearest' });
}
