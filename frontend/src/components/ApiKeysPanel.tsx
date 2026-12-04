import { useState } from 'react'
import type { Creds } from '../api'
import { CheckCircleIcon, ChevronDownIcon, KeyIcon, SpinnerIcon } from './Icons'
import { PasswordField } from './PasswordField'

type Props = {
  creds: Creds
  configured: string[]
  onSave: (creds: Creds) => Promise<void>
  defaultOpen?: boolean
}

type ProviderTab = 'openai' | 'claude' | 'openrouter'

export function ApiKeysPanel({ creds, configured, onSave, defaultOpen }: Props) {
  const [open, setOpen] = useState(!!defaultOpen)
  const [tab, setTab] = useState<ProviderTab>('openai')
  const [claudeAccess, setClaudeAccess] = useState<'apikey' | 'bedrock'>(
    creds.bedrock_access_key && !creds.anthropic_api_key ? 'bedrock' : 'apikey',
  )
  const [form, setForm] = useState<Creds>(creds)
  const [saving, setSaving] = useState(false)

  const set = (field: keyof Creds) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [field]: e.target.value }))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await onSave(form)
      setOpen(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <details className="card" open={open} onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
      <summary
        style={{
          cursor: 'pointer',
          fontWeight: 600,
          display: 'flex',
          alignItems: 'center',
          gap: '0.55rem',
          flexWrap: 'wrap',
        }}
      >
        <KeyIcon size={17} />
        API keys
        {configured.length ? (
          <span className="muted" style={{ fontWeight: 500, display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <CheckCircleIcon size={14} className="ok" />
            {configured.join(', ')} configured &mdash; click to change
          </span>
        ) : (
          <span className="muted" style={{ fontWeight: 500 }}>
            none configured yet &mdash; click to add
          </span>
        )}
        <span
          className="muted"
          style={{ marginLeft: 'auto', display: 'inline-flex', transition: 'transform 150ms ease', transform: open ? 'rotate(180deg)' : 'none' }}
        >
          <ChevronDownIcon size={16} />
        </span>
      </summary>

      <form onSubmit={submit} style={{ marginTop: '0.75rem' }}>
        <label>Provider</label>
        <div className="tabs">
          {(['openai', 'claude', 'openrouter'] as ProviderTab[]).map((t) => (
            <button
              key={t}
              type="button"
              className={'tabbtn' + (tab === t ? ' active' : '')}
              onClick={() => setTab(t)}
            >
              {t === 'openai' ? 'OpenAI' : t === 'claude' ? 'Claude (Anthropic)' : 'OpenRouter'}
            </button>
          ))}
        </div>

        {tab === 'openai' && (
          <div className="tabpanel">
            <label htmlFor="openai_api_key">OpenAI API key</label>
            <PasswordField
              id="openai_api_key"
              value={form.openai_api_key}
              onChange={set('openai_api_key')}
              placeholder="sk-..."
            />
          </div>
        )}

        {tab === 'claude' && (
          <div className="tabpanel">
            <label>How do you want to reach Claude?</label>
            <div className="checkrow">
              <input
                type="radio"
                id="claude_apikey_radio"
                checked={claudeAccess === 'apikey'}
                onChange={() => setClaudeAccess('apikey')}
              />
              <label htmlFor="claude_apikey_radio" style={{ display: 'inline', margin: 0 }}>
                Anthropic API key
              </label>
            </div>
            <div className="checkrow">
              <input
                type="radio"
                id="claude_bedrock_radio"
                checked={claudeAccess === 'bedrock'}
                onChange={() => setClaudeAccess('bedrock')}
              />
              <label htmlFor="claude_bedrock_radio" style={{ display: 'inline', margin: 0 }}>
                AWS Bedrock
              </label>
            </div>

            {claudeAccess === 'apikey' ? (
              <div style={{ marginTop: '0.75rem' }}>
                <label htmlFor="anthropic_api_key">Anthropic API key</label>
                <PasswordField
                  id="anthropic_api_key"
                  value={form.anthropic_api_key}
                  onChange={set('anthropic_api_key')}
                  placeholder="sk-ant-..."
                />
              </div>
            ) : (
              <div style={{ marginTop: '0.75rem' }}>
                <p className="muted">
                  These AWS credentials also unlock other Bedrock-hosted models (Llama, Nova, Mistral, ...).
                </p>
                <div className="grid2">
                  <div>
                    <label htmlFor="bedrock_access_key">AWS access key ID</label>
                    <input
                      type="text"
                      id="bedrock_access_key"
                      value={form.bedrock_access_key}
                      onChange={set('bedrock_access_key')}
                    />
                  </div>
                  <div>
                    <label htmlFor="bedrock_secret_key">AWS secret access key</label>
                    <PasswordField
                      id="bedrock_secret_key"
                      value={form.bedrock_secret_key}
                      onChange={set('bedrock_secret_key')}
                    />
                  </div>
                </div>
                <div className="grid2">
                  <div>
                    <label htmlFor="bedrock_region">Region</label>
                    <input
                      type="text"
                      id="bedrock_region"
                      value={form.bedrock_region}
                      onChange={set('bedrock_region')}
                      placeholder="us-east-1"
                    />
                  </div>
                  <div>
                    <label htmlFor="bedrock_session_token">Session token (optional)</label>
                    <PasswordField
                      id="bedrock_session_token"
                      value={form.bedrock_session_token}
                      onChange={set('bedrock_session_token')}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'openrouter' && (
          <div className="tabpanel">
            <label htmlFor="openrouter_api_key">OpenRouter API key</label>
            <PasswordField
              id="openrouter_api_key"
              value={form.openrouter_api_key}
              onChange={set('openrouter_api_key')}
              placeholder="sk-or-..."
            />
            <p className="muted">
              One OpenRouter key gives you access to many vendors' models under a single account.
            </p>
          </div>
        )}

        <p className="muted">Keys are kept only in your signed browser session, never written to disk.</p>
        <button type="submit" disabled={saving}>
          {saving && <SpinnerIcon size={15} />}
          {saving ? 'Saving…' : 'Save & refresh models'}
        </button>
      </form>
    </details>
  )
}
