/**
 * Rule for every drop-down (Khushal, 28 Dec): the list never reaches past the window it was opened from. What does not fit scrolls.
 */
const GAP = 8
const LOW = 120
const HIGH = 320

function space(field: Element, list: HTMLElement) {
  const box = field.closest('.MuiDialog-paper, .MuiDrawer-paper')?.getBoundingClientRect()
  const a = field.getBoundingClientRect()
  const below = Math.min(box?.bottom ?? window.innerHeight, window.innerHeight) - GAP - a.bottom
  const above = a.top - Math.max(box?.top ?? 0, 0) - GAP
  const need = Math.min(LOW, list.scrollHeight) // a short list still goes below
  const up = below < need && above > below
  return { a, up, max: Math.min(HIGH, Math.max(need, up ? above : below)) }
}

/** Select fields: runs just before MUI places the list. */
function fitSelect(list: HTMLElement) {
  const field = document.querySelector('.MuiSelect-select[aria-expanded="true"]')?.closest('.MuiInputBase-root')
  if (!field) return // a menu of a button
  const s = space(field, list)
  list.style.maxHeight = `${s.max}px`
  if (s.up) queueMicrotask(() => { list.style.top = `${s.a.top - list.offsetHeight}px` })
}

/** Search fields with a list: a step of Popper, before it measures. */
const fitList = {
  name: 'fitWindow', enabled: true, phase: 'beforeRead' as const,
  fn: ({ state }: { state: { elements: { reference: unknown; popper: HTMLElement }; options: { placement?: string }; placement: string; rects: { popper: { width: number; height: number } } } }) => {
    const field = state.elements.reference, list = state.elements.popper.querySelector<HTMLElement>('[role="listbox"]')
    if (!(field instanceof Element) || !list) return
    const s = space(field, list)
    list.style.maxHeight = `${s.max}px`
    state.options.placement = state.placement = s.up ? 'top-start' : 'bottom-start'
    state.rects.popper = { width: state.elements.popper.offsetWidth, height: state.elements.popper.offsetHeight }
  },
}

export const menuDefaults = { slotProps: { transition: { onEntering: fitSelect } } }
export const autocompleteDefaults = { slotProps: { popper: { modifiers: [fitList] } } }
