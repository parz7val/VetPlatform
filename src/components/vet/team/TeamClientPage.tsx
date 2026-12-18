'use client'

import React, { useState, useRef, useCallback, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Users, Search } from 'lucide-react'
import {
  searchVeterinariansAction,
  connectVeterinarianAction,
  startColleagueChatAction,
} from '@/app/actions/team'
import { useGlobalPresence } from '@/hooks/useGlobalPresence'
import type {
  ColleagueProfile,
  TeamClientPageProps,
  VetGroup,
} from './types'
import { ProfileModal } from './components/ProfileModal'
import { CreateGroupModal } from './components/CreateGroupModal'
import { TeamDirectoryView } from './components/TeamDirectoryView'
import { TeamSearchView } from './components/TeamSearchView'
import { useToast } from '@/components/ui/toast'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'

export default function TeamClientPage({
  initialColleagues,
  currentUser,
  unreadCounts = {},
}: TeamClientPageProps) {
  const router = useRouter()
  const [tab, setTab] = useState<'directory' | 'search'>('directory')
  const [colleagues] = useState<ColleagueProfile[]>(initialColleagues)

  /* Global Presence */
  const onlineProfileIds = useGlobalPresence()

  /* Search state */
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<ColleagueProfile[]>([])
  const [searching, setSearching] = useState(false)
  const [searched, setSearched] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  /* Action state */
  const [connectingId, setConnectingId] = useState<string | null>(null)
  const [chattingId, setChattingId] = useState<string | null>(null)
  const [profileModal, setProfileModal] = useState<ColleagueProfile | null>(null)

  /* Invite link */
  const [generating, setGenerating] = useState(false)
  const [copied, setCopied] = useState(false)

  /* Groups state */
  const [groups, setGroups] = useState<VetGroup[]>([])
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false)

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('vet_team_groups')
      if (saved) {
        try {
          setGroups(JSON.parse(saved))
        } catch (e) {
          console.error('Error parsing groups from localStorage', e)
        }
      }
    }
  }, [])

  const saveGroups = (newGroups: VetGroup[]) => {
    setGroups(newGroups)
    localStorage.setItem('vet_team_groups', JSON.stringify(newGroups))
  }

  /* Group to delete confirmation */
  const [groupToDelete, setGroupToDelete] = useState<VetGroup | null>(null)
  const { toast } = useToast()
  const addToast = useCallback(
    (message: string, type: 'success' | 'error' = 'success') => {
      toast(message, type)
    },
    [toast]
  )

  /* Debounced search */
  const doSearch = useCallback(
    async (q: string) => {
      if (!q.trim()) {
        setResults([])
        setSearched(false)
        return
      }
      setSearching(true)
      setSearched(false)
      const res = await searchVeterinariansAction(q)
      setSearching(false)
      setSearched(true)
      if (res.success && res.data) {
        setResults(res.data as ColleagueProfile[])
      } else {
        addToast(res.error ?? 'Error al buscar', 'error')
      }
    },
    []
  )

  const handleQueryChange = (val: string) => {
    setQuery(val)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => doSearch(val), 450)
  }

  /* Connect colleague */
  const handleConnect = async (targetId: string) => {
    setConnectingId(targetId)
    const res = await connectVeterinarianAction(targetId)
    setConnectingId(null)
    if (!res.success) {
      addToast(res.error ?? 'Error al conectar', 'error')
      return
    }
    addToast('¡Conectado! Ya son colegas.', 'success')
    setResults((prev) =>
      prev.map((v) => (v.id === targetId ? { ...v, isColleague: true } : v))
    )
    if (profileModal?.id === targetId) {
      setProfileModal((prev) => (prev ? { ...prev, isColleague: true } : null))
    }
  }

  /* Start chat */
  const handleChat = async (targetId: string) => {
    setChattingId(targetId)
    const res = await startColleagueChatAction(targetId)
    setChattingId(null)
    if (!res.success || !res.conversationId) {
      addToast(res.error ?? 'Error al abrir chat', 'error')
      return
    }
    setProfileModal(null)
    router.push(`/vet/messages/${res.conversationId}`)
  }

  /* Copy invite link */
  const handleCopyLink = async () => {
    if (generating) return
    setGenerating(true)
    try {
      const res = await fetch('/api/vet/team/invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      })
      const data = await res.json()
      if (!res.ok) {
        addToast(data.error || 'Error al generar enlace', 'error')
        return
      }
      await navigator.clipboard.writeText(data.url)
      setCopied(true)
      addToast('Enlace copiado al portapapeles', 'success')
      setTimeout(() => setCopied(false), 2000)
    } catch {
      addToast('Error de conexión', 'error')
    } finally {
      setGenerating(false)
    }
  }

  const handleCreateGroup = (groupName: string, memberIds: string[]) => {
    const newGroup: VetGroup = {
      id: Math.random().toString(36).substring(2, 9),
      name: groupName,
      memberIds,
      createdAt: new Date().toISOString(),
    }
    saveGroups([...groups, newGroup])
    addToast(`Grupo "${groupName}" creado con éxito`, 'success')
  }

  const handleDeleteGroup = (group: VetGroup) => {
    setGroupToDelete(group)
  }

  const confirmDeleteGroup = () => {
    if (!groupToDelete) return
    saveGroups(groups.filter((x) => x.id !== groupToDelete.id))
    addToast(`Grupo "${groupToDelete.name}" eliminado`, 'success')
    setGroupToDelete(null)
  }

  const handleGroupChat = (group: VetGroup) => {
    addToast(`Iniciando chat con el grupo "${group.name}"...`, 'success')
  }

  return (
    <>
      <style>{`
        @keyframes vp-fade-in { from { opacity:0 } to { opacity:1 } }
        @keyframes vp-slide-up { from { opacity:0; transform:translate(-50%,-44%) } to { opacity:1; transform:translate(-50%,-50%) } }
        .vp-tab-btn { border:none; background:transparent; cursor:pointer; font-family:var(--vp-font-body); transition:color .15s; }
        .vp-tab-btn:focus-visible { outline:2px solid var(--vp-coral); outline-offset:2px; border-radius:8px; }
        
        .vp-card-responsive {
          background: #fff;
          border: 1px solid var(--vp-border);
          border-radius: 18px;
          padding: 16px;
          display: flex;
          align-items: center;
          gap: 14px;
          transition: box-shadow 0.2s, border-color 0.2s;
        }

        @media (max-width: 580px) {
          .vp-card-responsive {
            flex-direction: column;
            text-align: center;
            padding: 20px 16px;
          }
          .vp-card-avatar-wrapper {
            display: flex;
            justify-content: center;
            width: 100%;
          }
          .vp-card-text-wrapper {
            width: 100%;
          }
          .vp-card-title-row {
            justify-content: center !important;
            margin-top: 4px;
          }
          .vp-card-actions-wrapper {
            width: 100%;
            justify-content: center !important;
            margin-top: 8px;
          }
        }
      `}</style>

      {/* Title & Subtitle */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 28 }}>
        <div
          style={{
            width: 52,
            height: 52,
            borderRadius: 16,
            background: 'rgba(238,114,109,0.1)',
            color: 'var(--vp-coral)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Users size={26} />
        </div>
        <div>
          <h1
            style={{
              fontFamily: 'var(--vp-font-display)',
              fontSize: 24,
              fontWeight: 800,
              color: 'var(--vp-ink)',
              margin: 0,
            }}
          >
            Equipo
          </h1>
          <p
            style={{
              fontFamily: 'var(--vp-font-body)',
              fontSize: 13,
              color: 'var(--vp-muted)',
              margin: '2px 0 0',
            }}
          >
            Conecta y colabora con tu equipo veterinario
          </p>
        </div>
      </div>

      {/* Tab bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          background: 'var(--vp-surface)',
          borderRadius: 14,
          padding: 4,
          marginBottom: 24,
          width: 'fit-content',
          border: '1px solid var(--vp-border)',
        }}
      >
        {(
          [
            { key: 'directory', label: 'Directorio', icon: <Users size={14} /> },
            { key: 'search', label: 'Buscar Veterinarios', icon: <Search size={14} /> },
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            className="vp-tab-btn"
            onClick={() => setTab(t.key)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '7px 16px',
              borderRadius: 10,
              fontSize: 13,
              fontWeight: 600,
              background: tab === t.key ? '#fff' : 'transparent',
              color: tab === t.key ? 'var(--vp-coral)' : 'var(--vp-muted)',
              boxShadow: tab === t.key ? '0 1px 4px rgba(0,0,0,0.08)' : 'none',
            }}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {/* Content */}
      {tab === 'directory' ? (
        <TeamDirectoryView
          colleagues={colleagues}
          currentUser={currentUser}
          unreadCounts={unreadCounts}
          onlineProfileIds={onlineProfileIds}
          generatingInvite={generating}
          copiedInvite={copied}
          onCopyInviteLink={handleCopyLink}
          onAddToast={addToast}
          onChat={handleChat}
          chattingId={chattingId}
          onSwitchToSearch={() => setTab('search')}
          groups={groups}
          onOpenCreateGroup={() => setIsGroupModalOpen(true)}
          onDeleteGroup={handleDeleteGroup}
          onGroupChat={handleGroupChat}
        />
      ) : (
        <TeamSearchView
          query={query}
          onQueryChange={handleQueryChange}
          onClearQuery={() => {
            setQuery('')
            setResults([])
            setSearched(false)
          }}
          searching={searching}
          searched={searched}
          results={results}
          onViewProfile={setProfileModal}
          onConnect={handleConnect}
          onChat={handleChat}
          connectingId={connectingId}
          chattingId={chattingId}
        />
      )}

      {/* Profile detail modal */}
      {profileModal && (
        <ProfileModal
          vet={profileModal}
          onClose={() => setProfileModal(null)}
          onConnect={handleConnect}
          onChat={handleChat}
          connectingId={connectingId}
          chattingId={chattingId}
        />
      )}

      {/* Group Creation Modal */}
      <CreateGroupModal
        isOpen={isGroupModalOpen}
        onClose={() => setIsGroupModalOpen(false)}
        colleagues={colleagues}
        onCreateGroup={handleCreateGroup}
      />

      {/* Group Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(groupToDelete)}
        title="Eliminar grupo de trabajo"
        description={
          groupToDelete
            ? `Se eliminará el grupo "${groupToDelete.name}" de tus accesos locales.`
            : ''
        }
        confirmLabel="Eliminar"
        variant="danger"
        onConfirm={confirmDeleteGroup}
        onCancel={() => setGroupToDelete(null)}
      />
    </>
  )
}
