'use client'

export default function LogoutButton() {
  async function handleLogout() {
    await fetch('/api/auth/login', { method: 'DELETE' })
    window.location.href = '/login'
  }

  return (
    <button onClick={handleLogout} className="text-sm font-medium text-muted hover:text-danger transition-colors">
      Logout
    </button>
  )
}
