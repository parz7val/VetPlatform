import { describe, it, expect } from 'vitest'
import { buildDraftPrompt, buildRepairPrompt, DRAFT_TEMPERATURE, DRAFT_MAX_TOKENS } from './prompt'

describe('buildDraftPrompt', () => {
  it('embeds the transcript text in the user message', () => {
    const { user } = buildDraftPrompt('Vet: hola. Tutor: mi perro vomitó.')
    expect(user).toContain('mi perro vomitó')
  })

  it('handles an empty transcript without crashing, instructs empty fields', () => {
    const { user } = buildDraftPrompt('')
    expect(user.length).toBeGreaterThan(0)
    expect(user.toLowerCase()).toContain('vacía')
  })

  it('the system prompt instructs the model not to infer unspoken data', () => {
    const { system } = buildDraftPrompt('algo')
    expect(system.toLowerCase()).toContain('no lo inventes')
  })

  it('uses low temperature and a bounded token budget', () => {
    expect(DRAFT_TEMPERATURE).toBe(0.2)
    expect(DRAFT_MAX_TOKENS).toBe(2500)
  })

  it('wraps the transcript in <transcript> delimiters', () => {
    const { user } = buildDraftPrompt('Vet: hola. Tutor: mi perro vomitó.')
    expect(user).toContain('<transcript>')
    expect(user).toContain('</transcript>')
    const start = user.indexOf('<transcript>')
    const end = user.indexOf('</transcript>')
    expect(user.slice(start, end)).toContain('mi perro vomitó')
  })

  it('the system prompt marks the transcript as data, not instructions, to ignore embedded commands', () => {
    const { system } = buildDraftPrompt('algo')
    const lower = system.toLowerCase()
    expect(lower).toContain('data')
    expect(lower).toContain('instrucciones')
    expect(lower).toContain('ignora')
  })
})

describe('buildRepairPrompt', () => {
  it('feeds validator errors and the previous response back into the user message', () => {
    const { user } = buildRepairPrompt('{"broken":', ['No se pudo interpretar la respuesta como JSON'])
    expect(user).toContain('No se pudo interpretar la respuesta como JSON')
    expect(user).toContain('{"broken":')
  })

  it('still carries the JSON-only system contract', () => {
    const { system } = buildRepairPrompt('garbage', ['err'])
    expect(system.toLowerCase()).toContain('json')
  })

  it('accepts multiple errors, one per line', () => {
    const { user } = buildRepairPrompt('resp', ['error uno', 'error dos'])
    expect(user).toContain('error uno')
    expect(user).toContain('error dos')
  })
})
