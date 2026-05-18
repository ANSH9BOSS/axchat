import bcrypt from 'bcryptjs'
import { createClient } from '@/lib/supabase/client'

const SALT_ROUNDS = 10

// Password validation helper
const validatePassword = (password: string): { valid: boolean; errors: string[] } => {
  const errors: string[] = []
  
  if (password.length < 8) {
    errors.push('At least 8 characters')
  }
  if (!/[A-Z]/.test(password)) {
    errors.push('One uppercase letter')
  }
  if (!/[a-z]/.test(password)) {
    errors.push('One lowercase letter')
  }
  if (!/\d/.test(password)) {
    errors.push('One number')
  }
  if (!/[!@#$%^&*]/.test(password)) {
    errors.push('One special character (!@#$%^&*)')
  }
  
  return {
    valid: errors.length === 0,
    errors,
  }
}

// Client-side authentication
export const authClient = {
  async signup(username: string, fullName: string, password: string) {
    const supabase = createClient()
    
    try {
      // Validate password
      const passwordValidation = validatePassword(password)
      if (!passwordValidation.valid) {
        return { error: `Password must have: ${passwordValidation.errors.join(', ')}` }
      }

      // Validate username format
      if (!/^[a-zA-Z0-9_-]{3,}$/.test(username)) {
        return { error: 'Username must be 3+ characters (letters, numbers, _, - only)' }
      }

      // Validate full name
      if (fullName.trim().length < 2) {
        return { error: 'Full name must be at least 2 characters' }
      }
      
      // Hash password
      const passwordHash = await bcrypt.hash(password, SALT_ROUNDS)
      
      // Check if username already exists
      const { data: existingUser, error: checkError } = await supabase
        .from('users')
        .select('id')
        .eq('username', username.toLowerCase())
        .single()
      
      if (existingUser) {
        return { error: 'Username already taken' }
      }
      
      if (checkError && checkError.code !== 'PGRST116') {
        // PGRST116 is "no rows returned" which is expected
        return { error: 'Failed to check username availability' }
      }
      
      // Create user
      const { data: newUser, error: insertError } = await supabase
        .from('users')
        .insert({
          username: username.toLowerCase(),
          full_name: fullName.trim(),
          password_hash: passwordHash,
        })
        .select()
        .single()
      
      if (insertError) {
        if (insertError.code === '23505') {
          return { error: 'Username already taken' }
        }
        return { error: insertError.message || 'Failed to create user' }
      }
      
      return { data: newUser }
    } catch (error) {
      console.error('[v0] Signup error:', error)
      return { error: 'An unexpected error occurred during signup' }
    }
  },

  async login(username: string, password: string) {
    const supabase = createClient()
    
    try {
      // Get user by username
      const { data: user, error: selectError } = await supabase
        .from('users')
        .select('*')
        .eq('username', username.toLowerCase())
        .single()
      
      if (selectError || !user) {
        return { error: 'Invalid username or password' }
      }
      
      // Verify password
      const passwordMatch = await bcrypt.compare(password, user.password_hash)
      
      if (!passwordMatch) {
        return { error: 'Invalid username or password' }
      }
      
      // Store session in localStorage (client-side)
      if (typeof window !== 'undefined') {
        localStorage.setItem('user_id', user.id)
        localStorage.setItem('username', user.username)
      }
      
      return { data: user }
    } catch (error) {
      return { error: 'An unexpected error occurred' }
    }
  },

  async getCurrentUser() {
    const supabase = createClient()
    
    try {
      const userId = typeof window !== 'undefined' ? localStorage.getItem('user_id') : null
      
      if (!userId) return null
      
      const { data: user, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', userId)
        .single()
      
      if (error || !user) return null
      
      return user
    } catch (error) {
      return null
    }
  },

  async logout() {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('user_id')
      localStorage.removeItem('username')
    }
  },

  async checkUsernameAvailable(username: string): Promise<{ available: boolean; error?: string }> {
    const supabase = createClient()
    
    try {
      const { data, error } = await supabase
        .from('users')
        .select('id')
        .eq('username', username.toLowerCase())
        .maybeSingle()
      
      if (error) {
        console.error('[v0] Username check error:', error)
        return { available: false, error: 'Unable to check username' }
      }
      
      // If data is null, username is available
      return { available: !data }
    } catch (error) {
      console.error('[v0] Username check exception:', error)
      return { available: false, error: 'Unable to check username' }
    }
  },
}
