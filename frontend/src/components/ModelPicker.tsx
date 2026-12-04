import { useMemo, useState } from 'react'
import type { ModelInfo } from '../api'
import { AlertIcon, ChevronDownIcon, ChevronRightIcon, SearchIcon } from './Icons'

type Props = {
  models: Record<string, ModelInfo[]>
  errors: Record<string, string>
  selected: Set<string>
  onChange: (next: Set<string>) => void
}

export function ModelPicker({ models, errors, selected, onChange }: Props) {
  const providers = Object.keys(models)
  const [tab, setTab] = useState<string>(providers[0] ?? '')
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})
  const [filter, setFilter] = useState<Record<string, string>>({})

  const activeTab = providers.includes(tab) ? tab : providers[0]

  const toggle = (spec: string) => {
    const next = new Set(selected)
    if (next.has(spec)) next.delete(spec)
    else next.add(spec)
    onChange(next)
  }

  const setAllVisible = (_provider: string, checked: boolean, visible: ModelInfo[]) => {
    const next = new Set(selected)
    for (const m of visible) {
      const spec = `${m.provider}:${m.id}`
      if (checked) next.add(spec)
      else next.delete(spec)
    }
    onChange(next)
  }

  return (
    <div>
      <label>
        Models to test &mdash; pick a provider, then tick its models ({selected.size} selected overall)
      </label>

      {Object.entries(errors).map(([name, msg]) => (
        <p key={name} className="err">
          <AlertIcon size={15} />
          {name}: could not list models &mdash; {msg}
        </p>
      ))}

      {providers.length === 0 ? (
        <p className="muted">No providers configured yet &mdash; open "API keys" above.</p>
      ) : (
        <>
          <div className="tabs">
            {providers.map((p) => (
              <button
                key={p}
                type="button"
                className={'tabbtn' + (p === activeTab ? ' active' : '')}
                onClick={() => setTab(p)}
              >
                {p} ({models[p].length})
              </button>
            ))}
          </div>

          {providers.map((p) =>
            p === activeTab ? (
              <ProviderPanel
                key={p}
                provider={p}
                items={models[p]}
                selected={selected}
                collapsed={!!collapsed[p]}
                filterText={filter[p] ?? ''}
                onToggleCollapse={() => setCollapsed((c) => ({ ...c, [p]: !c[p] }))}
                onFilterChange={(v) => setFilter((f) => ({ ...f, [p]: v }))}
                onToggleModel={toggle}
                onSetAllVisible={setAllVisible}
              />
            ) : null,
          )}
        </>
      )}
    </div>
  )
}

function ProviderPanel({
  provider,
  items,
  selected,
  collapsed,
  filterText,
  onToggleCollapse,
  onFilterChange,
  onToggleModel,
  onSetAllVisible,
}: {
  provider: string
  items: ModelInfo[]
  selected: Set<string>
  collapsed: boolean
  filterText: string
  onToggleCollapse: () => void
  onFilterChange: (v: string) => void
  onToggleModel: (spec: string) => void
  onSetAllVisible: (provider: string, checked: boolean, visible: ModelInfo[]) => void
}) {
  const visible = useMemo(() => {
    const q = filterText.trim().toLowerCase()
    if (!q) return items
    return items.filter((m) => m.label.toLowerCase().includes(q))
  }, [items, filterText])

  return (
    <div className="tabpanel model-tabpanel">
      <div className="modelpanel-toolbar">
        <button type="button" className="collapsebtn" onClick={onToggleCollapse}>
          {collapsed ? <ChevronRightIcon size={14} /> : <ChevronDownIcon size={14} />} {items.length} models
        </button>
        <div className="search-wrap">
          <SearchIcon size={15} />
          <input
            type="text"
            className="modelfilter"
            placeholder={`Filter ${provider} models…`}
            value={filterText}
            onChange={(e) => onFilterChange(e.target.value)}
          />
        </div>
        <button type="button" className="linklike" onClick={() => onSetAllVisible(provider, true, visible)}>
          select all
        </button>
        <button type="button" className="linklike" onClick={() => onSetAllVisible(provider, false, visible)}>
          clear
        </button>
      </div>
      {!collapsed && (
        <div className="modellist">
          {visible.length === 0 ? (
            <p className="muted">No models match.</p>
          ) : (
            visible.map((m) => {
              const spec = `${m.provider}:${m.id}`
              return (
                <div className="checkrow" key={spec}>
                  <input
                    type="checkbox"
                    id={`m_${spec}`}
                    checked={selected.has(spec)}
                    onChange={() => onToggleModel(spec)}
                  />
                  <label htmlFor={`m_${spec}`} style={{ display: 'inline', margin: 0 }}>
                    {m.label}
                  </label>
                </div>
              )
            })
          )}
        </div>
      )}
    </div>
  )
}
