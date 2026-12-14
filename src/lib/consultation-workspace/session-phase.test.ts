import { describe, it, expect } from 'vitest'
import { getPhaseControls } from './session-phase'

describe('getPhaseControls', () => {
  it('enables STT, video and Finalizar while in-call with the call open', () => {
    expect(getPhaseControls('in-call', true)).toEqual({
      sttEnabled: true,
      showVideo: true,
      showFinalizarConsulta: true,
    })
  })

  it('keeps everything off while in-call but the call has not opened yet', () => {
    expect(getPhaseControls('in-call', false)).toEqual({
      sttEnabled: false,
      showVideo: false,
      showFinalizarConsulta: false,
    })
  })

  it('stops STT/video and hides Finalizar in wrap-up, regardless of callIsOpen', () => {
    expect(getPhaseControls('wrap-up', true)).toEqual({
      sttEnabled: false,
      showVideo: false,
      showFinalizarConsulta: false,
    })
    expect(getPhaseControls('wrap-up', false)).toEqual({
      sttEnabled: false,
      showVideo: false,
      showFinalizarConsulta: false,
    })
  })

  it('defaults wrap-up STT to off when wrapUpDictationOn is omitted', () => {
    expect(getPhaseControls('wrap-up', true).sttEnabled).toBe(false)
  })

  it('re-enables STT in wrap-up when wrapUpDictationOn is true, video/Finalizar stay off', () => {
    expect(getPhaseControls('wrap-up', true, true)).toEqual({
      sttEnabled: true,
      showVideo: false,
      showFinalizarConsulta: false,
    })
    expect(getPhaseControls('wrap-up', false, true)).toEqual({
      sttEnabled: true,
      showVideo: false,
      showFinalizarConsulta: false,
    })
  })

  it('ignores wrapUpDictationOn while in-call', () => {
    expect(getPhaseControls('in-call', true, true)).toEqual({
      sttEnabled: true,
      showVideo: true,
      showFinalizarConsulta: true,
    })
  })
})
