import { useRef, useState, useSyncExternalStore } from 'react'
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField, Typography } from '@mui/material'

/** Themed replacement for the browser's confirm / prompt boxes. Mount <AskHost /> once on the screen that uses them. */
interface Ask {
  title: string
  text?: string
  /** Name of the confirming button: say what happens ("Delete"), not "OK". */
  action: string
  danger?: boolean
  /** Set for a question that needs a typed answer. */
  value?: string
  label?: string
  done: (answer: string | null) => void
}
let current: Ask | null = null
const subs = new Set<() => void>()
const show = (a: Ask | null) => { current?.done(null); current = a; subs.forEach((f) => f()) }

export const askConfirm = (title: string, text: string, action: string) =>
  new Promise<boolean>((done) => show({ title, text, action, danger: true, done: (a) => done(a !== null) }))
export const askText = (title: string, label: string, value = '', action = 'Save') =>
  new Promise<string | null>((done) => show({ title, label, value, action, done }))

export function AskHost() {
  const ask = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => current)
  return ask ? <AskBox key={ask.title} ask={ask} /> : null
}

function AskBox({ ask }: { ask: Ask }) {
  const typed = ask.value !== undefined
  const [v, setV] = useState(ask.value ?? '')
  const input = useRef<HTMLInputElement>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  // Focus once the dialog has opened: the text field (text selected), or Cancel for a destructive question.
  const focus = () => { if (typed) input.current?.select(); else cancel.current?.focus() }
  const close = (answer: string | null) => { ask.done(answer); current = null; subs.forEach((f) => f()) }
  const ok = !typed || !!v.trim()
  const submit = () => ok && close(typed ? v.trim() : 'yes')
  return (
    <Dialog open onClose={() => close(null)} maxWidth="xs" fullWidth slotProps={{ transition: { onEntered: focus } }}>
      <DialogTitle>{ask.title}</DialogTitle>
      <DialogContent>
        {ask.text && <Typography color="text.secondary">{ask.text}</Typography>}
        {typed && <TextField inputRef={input} fullWidth label={ask.label} value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); submit() } }} sx={{ mt: 1 }} />}
      </DialogContent>
      <DialogActions>
        <Button ref={cancel} onClick={() => close(null)}>Cancel</Button>
        <Button variant="contained" color={ask.danger ? 'error' : 'primary'} disabled={!ok} onClick={submit}>{ask.action}</Button>
      </DialogActions>
    </Dialog>
  )
}
