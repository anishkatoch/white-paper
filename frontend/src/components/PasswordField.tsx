import { useId, useState } from 'react'
import type { InputHTMLAttributes } from 'react'
import { EyeIcon, EyeOffIcon } from './Icons'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>

export function PasswordField(props: Props) {
  const [visible, setVisible] = useState(false)
  const describedId = useId()

  return (
    <div className="password-field">
      <input {...props} type={visible ? 'text' : 'password'} autoComplete="off" />
      <button
        type="button"
        className="password-toggle"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide value' : 'Show value'}
        aria-describedby={describedId}
        tabIndex={-1}
      >
        {visible ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
      </button>
      <span id={describedId} className="sr-only">
        Toggle visibility of this field
      </span>
    </div>
  )
}
