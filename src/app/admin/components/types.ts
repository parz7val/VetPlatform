export type AdminTabId = 'analytics' | 'users' | 'marketing' | 'support' | 'system'

export interface AdminVet {
  id: string
  user_id?: string
  full_name: string
  email: string
  created_at: string
  role: string
  is_tester?: boolean
}

export interface AdminOrderSummary {
  id: string
  owner_id: string
  status: string
  total_amount: number
  payment_method: string
  created_at: string
}

export interface AdminSupportRequest {
  id: string
  user_id: string
  subject?: string
  category?: string
  status: string
  message: string
  created_at: string
}

export interface AdminSearchedUser {
  id?: string
  user_id: string
  full_name: string
  email: string
  role: string
  is_tester: boolean
}
