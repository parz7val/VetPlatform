'use client'

import React from 'react'
import { WidgetIA } from './WidgetIA'
import { WidgetTranscript } from './WidgetTranscript'
import { WidgetInforme } from './WidgetInforme'
import { WidgetReceta } from './WidgetReceta'
import type {
  TabId,
  WidgetIAProps,
  WidgetTranscriptProps,
  WidgetInformeProps,
  WidgetRecetaProps,
} from '../types'

interface ConsultationWidgetsGridProps {
  isMobile: boolean
  isTablet: boolean
  showVideoColumn: boolean
  activeTab: TabId
  widgetIAProps: WidgetIAProps
  widgetTranscriptProps: WidgetTranscriptProps
  widgetInformeProps: WidgetInformeProps
  widgetRecetaProps: WidgetRecetaProps
}

export function ConsultationWidgetsGrid({
  isMobile,
  isTablet,
  showVideoColumn,
  activeTab,
  widgetIAProps,
  widgetTranscriptProps,
  widgetInformeProps,
  widgetRecetaProps,
}: ConsultationWidgetsGridProps) {
  if (isMobile) {
    return (
      <div style={{ flex: 1, overflow: 'hidden', background: '#fff', margin: 12, borderRadius: 16, border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
        {activeTab === 'ia' && <WidgetIA {...widgetIAProps} />}
        {activeTab === 'transcript' && <WidgetTranscript {...widgetTranscriptProps} />}
        {activeTab === 'informe' && <WidgetInforme {...widgetInformeProps} />}
        {activeTab === 'receta' && <WidgetReceta {...widgetRecetaProps} />}
      </div>
    )
  }

  return (
    <>
      <div style={{ gridColumn: isTablet ? '1' : (showVideoColumn ? '2' : '1'), gridRow: isTablet ? '2' : '1', background: '#fff', borderRadius: 16, border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.02)', overflow: 'hidden', minHeight: isTablet ? 300 : undefined, display: 'flex', flexDirection: 'column', height: '100%' }}>
        <WidgetIA {...widgetIAProps} />
      </div>
      <div style={{ gridColumn: isTablet ? '2' : (showVideoColumn ? '3' : '2'), gridRow: isTablet ? '2' : '1', background: '#fff', borderRadius: 16, border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.02)', overflow: 'hidden', minHeight: isTablet ? 300 : undefined, display: 'flex', flexDirection: 'column', height: '100%' }}>
        <WidgetTranscript {...widgetTranscriptProps} />
      </div>
      <div style={{ gridColumn: isTablet ? '1 / span 2' : (showVideoColumn ? '4' : '3'), gridRow: isTablet ? '3' : '1', background: '#fff', borderRadius: 16, border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.02)', overflow: 'hidden', minHeight: isTablet ? 320 : undefined, display: 'flex', flexDirection: 'column', height: '100%' }}>
        <WidgetInforme {...widgetInformeProps} />
      </div>
      <div style={{ gridColumn: isTablet ? '1 / span 2' : (showVideoColumn ? '2 / span 3' : '1 / span 3'), gridRow: isTablet ? '4' : '2', background: '#fff', borderRadius: isTablet ? 16 : 12, border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.02)', overflow: 'hidden', minHeight: isTablet ? 180 : 140 }}>
        <WidgetReceta {...widgetRecetaProps} />
      </div>
    </>
  )
}
