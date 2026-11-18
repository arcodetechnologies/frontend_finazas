import type { ButtonHTMLAttributes } from 'react'
import { Icon } from './Icon'
import type { IconName } from './Icon'
import './ActionButton.css'

type ActionTone = 'neutral' | 'edit' | 'warning' | 'danger' | 'positive'

export function ActionButton({
  tone = 'neutral',
  icon,
  className = '',
  children,
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: ActionTone; icon?: IconName }) {
  return (
    <button {...props} type={type} className={`action-button action-${tone} ${className}`.trim()}>
      {icon && <Icon name={icon} size={16} />}
      {children}
    </button>
  )
}
