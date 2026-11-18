import { useLayoutEffect, useRef, useState } from 'react'
import type { InputHTMLAttributes } from 'react'
import { interpretarColones, mostrarMontoEditable, MAXIMO_MONTO_COLONES } from '../format/colones'
import type { EntradaColones } from '../format/colones'
import './ColonesInput.css'

type ColonesInputProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type' | 'inputMode' | 'value' | 'defaultValue' | 'onChange' | 'min' | 'max' | 'step' | 'name'
> & {
  id: string
  name?: string
  value?: string | null
  defaultValue?: string
  onValueChange?: (canonical: string | null) => void
  min?: number
  max?: number
}

export function ColonesInput({
  id,
  name,
  value,
  defaultValue = '',
  onValueChange,
  min = 0.01,
  max = MAXIMO_MONTO_COLONES,
  required,
  disabled,
  readOnly,
  onBlur,
  onInvalid,
  'aria-describedby': describedBy,
  ...props
}: ColonesInputProps) {
  const [draft, setDraft] = useState<EntradaColones>(() => ({
    value: value === undefined ? defaultValue : value,
    text: mostrarMontoEditable(value ?? defaultValue),
    error: '',
  }))
  const [touched, setTouched] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const caret = useRef<number | null>(null)
  const canonical = value === undefined ? draft.value : value
  const current =
    canonical === draft.value
      ? draft
      : { value: canonical, text: mostrarMontoEditable(canonical ?? ''), error: '' }
  const error =
    current.value === null
      ? current.error || 'Revisa el formato del monto.'
      : current.value === ''
        ? required
          ? 'Ingresa el monto.'
          : ''
        : Number(current.value) < min
          ? `El monto debe ser al menos ${mostrarMontoEditable(String(min))}.`
          : Number(current.value) > max
            ? `El monto no puede superar ${mostrarMontoEditable(String(max))}.`
            : ''

  useLayoutEffect(() => {
    const control = input.current
    control?.setCustomValidity(error)
    if (control && caret.current !== null && control === document.activeElement) {
      control.setSelectionRange(caret.current, caret.current)
      caret.current = null
    }
  }, [current.text, error])

  function apply(text: string, editing: boolean, cursor: number) {
    const parsed = interpretarColones(text, editing)
    // Conserva la posición lógica al agregar o quitar separadores a la izquierda del cursor.
    const logical = text.slice(0, cursor).replace(/[^\d,]/g, '').length
    let position = parsed.text.length
    if (cursor !== text.length && !parsed.error) {
      let count = 0
      position = 0
      while (position < parsed.text.length && count < logical) {
        if (/[\d,]/.test(parsed.text[position])) count++
        position++
      }
    }
    caret.current = position
    setDraft(parsed)
    onValueChange?.(parsed.value)
  }

  return (
    <div className="colones-field">
      <div className="colones-control">
        <span className="colones-symbol" aria-hidden="true">
          ₡
        </span>
        <input
          {...props}
          ref={input}
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete={props.autoComplete ?? 'off'}
          value={current.text}
          required={required}
          disabled={disabled}
          readOnly={readOnly}
          placeholder={props.placeholder ?? '0,00'}
          className={`colones-input ${props.className ?? ''}`}
          aria-invalid={Boolean(error && (touched || current.error)) || undefined}
          aria-describedby={[describedBy, `${id}-colones-hint`].filter(Boolean).join(' ')}
          onChange={(event) => {
            const native = event.nativeEvent as InputEvent
            let text = event.target.value
            const cursor = event.target.selectionStart ?? text.length
            const decimalKey = native.inputType === 'insertText' && native.data === '.'
            if (decimalKey) text = text.slice(0, cursor - 1) + ',' + text.slice(cursor)
            const editing =
              current.value !== null &&
              (decimalKey ||
                native.inputType?.startsWith('delete') ||
                (native.inputType === 'insertText' && /^[\d,]$/.test(native.data ?? '')))
            apply(text, Boolean(editing), cursor)
          }}
          onPaste={(event) => {
            event.preventDefault()
            const control = event.currentTarget
            const start = control.selectionStart ?? 0,
              end = control.selectionEnd ?? control.value.length
            const pasted = event.clipboardData.getData('text')
            apply(
              control.value.slice(0, start) + pasted + control.value.slice(end),
              false,
              start + pasted.length,
            )
          }}
          onBlur={(event) => {
            setTouched(true)
            if (current.value !== null) {
              const [integer, fraction] = current.value.split('.')
              const formatted =
                current.value && current.text.includes(',')
                  ? mostrarMontoEditable(integer) + ',' + (fraction ?? '').padEnd(2, '0')
                  : mostrarMontoEditable(current.value)
              // Completar céntimos visualmente no cambia el valor ni el identificador del reintento.
              setDraft({ value: current.value, text: formatted, error: '' })
            }
            onBlur?.(event)
          }}
          onInvalid={(event) => {
            setTouched(true)
            onInvalid?.(event)
          }}
        />
      </div>
      {name && <input type="hidden" name={name} value={canonical ?? ''} disabled={disabled} />}
      <small
        id={`${id}-colones-hint`}
        className={
          error && (touched || current.error) ? 'colones-hint colones-error' : 'colones-hint'
        }
      >
        {error && (touched || current.error)
          ? error
          : 'Los miles se separan solos. Usa coma para los céntimos.'}
      </small>
    </div>
  )
}
