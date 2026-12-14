'use client'

import React, { useState } from 'react'
import { Users } from 'lucide-react'
import UserRow from './UserRow'
import UserProfileDrawer, { DrawerUser } from './UserProfileDrawer'

interface UserListClientProps {
  users: DrawerUser[]
  searchQuery?: string
}

export default function UserListClient({ users, searchQuery }: UserListClientProps) {
  const [selectedUser, setSelectedUser] = useState<DrawerUser | null>(null)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)

  const handleOpenProfile = (user: DrawerUser) => {
    setSelectedUser(user)
    setIsDrawerOpen(true)
  }

  const handleCloseDrawer = () => {
    setIsDrawerOpen(false)
    setSelectedUser(null)
  }

  if (users.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-100 p-12 text-center shadow-sm">
        <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
          <Users size={24} strokeWidth={1.5} />
        </div>
        <p className="text-sm font-medium text-slate-600">
          {searchQuery ? `No hay usuarios que coincidan con "${searchQuery}"` : 'No hay usuarios registrados'}
        </p>
      </div>
    )
  }

  const currentSelectedUser = selectedUser 
    ? (users.find(u => u.user_id === selectedUser.user_id) ?? selectedUser)
    : null

  return (
    <>
      <div className="space-y-3">
        {users.map((user) => (
          <UserRow 
            key={user.user_id} 
            user={user} 
            onOpenProfile={handleOpenProfile} 
          />
        ))}
      </div>

      <UserProfileDrawer
        user={currentSelectedUser}
        isOpen={isDrawerOpen}
        onClose={handleCloseDrawer}
      />
    </>
  )
}
