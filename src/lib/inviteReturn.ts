const INVITE_RETURN_KEY = 'sheet-invite-return'

export function inviteReturnPath() {
  const token = sessionStorage.getItem(INVITE_RETURN_KEY)
  return token && /^[A-Za-z0-9_-]{43}$/.test(token) ? `/invite#${token}` : null
}

export function rememberInvite(token: string) {
  sessionStorage.setItem(INVITE_RETURN_KEY, token)
}

export function clearInvite() {
  sessionStorage.removeItem(INVITE_RETURN_KEY)
}
