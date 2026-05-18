'use client'

import { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { authClient } from '@/lib/auth'

export default function SignupPage() {
  const router = useRouter()
  const [username, setUsername] = useState('')
  const [fullName, setFullName] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [isLoading, setIsLoading] = useState(false)
  const [usernameAvailable, setUsernameAvailable] = useState<boolean | null>(null)
  const [checkingUsername, setCheckingUsername] = useState(false)
  const [usernameError, setUsernameError] = useState<string | null>(null)
  const [lastCheckedUsername, setLastCheckedUsername] = useState('')
  const debounceRef = useRef<NodeJS.Timeout | null>(null)

  // Reset availability when username changes
  const handleUsernameChange = (value: string) => {
    setUsername(value)
    setUsernameError(null)
    
    // Reset if username changed from last checked
    if (value !== lastCheckedUsername) {
      setUsernameAvailable(null)
    }
    
    // Clear any pending debounce
    if (debounceRef.current) {
      clearTimeout(debounceRef.current)
    }
    
    // Only check if username is 3+ chars
    if (value.length >= 3) {
      setCheckingUsername(true)
      debounceRef.current = setTimeout(async () => {
        try {
          const result = await authClient.checkUsernameAvailable(value)
          if (result.error) {
            setUsernameError(result.error)
            setUsernameAvailable(null)
          } else {
            setUsernameAvailable(result.available)
            setUsernameError(null)
          }
          setLastCheckedUsername(value)
        } catch (error) {
          setUsernameError('Unable to check username')
          setUsernameAvailable(null)
        } finally {
          setCheckingUsername(false)
        }
      }, 600)
    } else {
      setCheckingUsername(false)
      setUsernameAvailable(null)
    }
  }

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current)
      }
    }
  }, [])

  const validatePassword = (pwd: string): string[] => {
    const errors: string[] = []
    if (pwd.length < 8) errors.push('At least 8 characters')
    if (!/[A-Z]/.test(pwd)) errors.push('One uppercase letter')
    if (!/[a-z]/.test(pwd)) errors.push('One lowercase letter')
    if (!/\d/.test(pwd)) errors.push('One number')
    if (!/[!@#$%^&*]/.test(pwd)) errors.push('One special character (!@#$%^&*)')
    return errors
  }

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {}

    if (!username || username.length < 3) {
      newErrors.username = 'Username must be at least 3 characters'
    } else if (usernameAvailable === false) {
      newErrors.username = 'Username is already taken'
    } else if (usernameError) {
      newErrors.username = usernameError
    }

    if (!fullName || fullName.length < 2) {
      newErrors.fullName = 'Full name must be at least 2 characters'
    }

    const passwordErrors = validatePassword(password)
    if (passwordErrors.length > 0) {
      newErrors.password = `Password must have: ${passwordErrors.join(', ')}`
    }

    if (password !== confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!validateForm()) {
      toast.error('Please fix the errors above')
      return
    }

    setIsLoading(true)

    try {
      const { error: signupError } = await authClient.signup(username, fullName, password)

      if (signupError) {
        setErrors({ submit: signupError })
        toast.error(signupError)
      } else {
        toast.success('Account created successfully! Redirecting...')
        setTimeout(() => {
          router.push('/auth/signup-success')
        }, 1500)
      }
    } catch (err) {
      const errorMsg = 'An unexpected error occurred'
      setErrors({ submit: errorMsg })
      toast.error(errorMsg)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-4">
      <Card className="w-full max-w-md bg-slate-800 border-slate-700">
        <div className="p-8">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-white mb-2">Join AXChat</h1>
            <p className="text-slate-400">Create a new account</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Username
              </label>
              <div className="relative">
                <Input
                  type="text"
                  value={username}
                  onChange={(e) => handleUsernameChange(e.target.value)}
                  placeholder="Choose a username (3+ characters)"
                  disabled={isLoading}
                  className="bg-slate-700 border-slate-600 text-white placeholder:text-slate-500"
                />
                {checkingUsername && (
                  <span className="absolute right-3 top-2.5 text-xs text-slate-400">Checking...</span>
                )}
              </div>
              {!checkingUsername && usernameAvailable === true && (
                <p className="text-green-500 text-xs mt-1.5 font-medium">Username available</p>
              )}
              {!checkingUsername && usernameAvailable === false && (
                <p className="text-red-500 text-xs mt-1.5 font-medium">Username taken</p>
              )}
              {!checkingUsername && usernameError && (
                <p className="text-amber-500 text-xs mt-1.5 font-medium">{usernameError}</p>
              )}
              {errors.username && (
                <p className="text-red-500 text-xs mt-1.5 font-medium">{errors.username}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Full Name
              </label>
              <Input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter your full name"
                disabled={isLoading}
                className="bg-slate-700 border-slate-600 text-white placeholder:text-slate-500"
              />
              {errors.fullName && (
                <p className="text-red-500 text-xs mt-1.5 font-medium">{errors.fullName}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Password
              </label>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a strong password"
                disabled={isLoading}
                className="bg-slate-700 border-slate-600 text-white placeholder:text-slate-500"
              />
              {password && (
                <div className="mt-2 space-y-1">
                  <p className={`text-xs ${validatePassword(password).length === 0 ? 'text-green-500' : 'text-slate-400'}`}>
                    Password strength: {validatePassword(password).length === 0 ? 'Strong ✓' : 'Needs improvement'}
                  </p>
                  {validatePassword(password).length > 0 && (
                    <ul className="text-xs text-slate-400 space-y-0.5">
                      {validatePassword(password).map((req) => (
                        <li key={req}>• {req}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
              {errors.password && (
                <p className="text-red-500 text-xs mt-1.5 font-medium">{errors.password}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Confirm Password
              </label>
              <Input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm your password"
                disabled={isLoading}
                className="bg-slate-700 border-slate-600 text-white placeholder:text-slate-500"
              />
              {password && confirmPassword && password === confirmPassword && (
                <p className="text-green-500 text-xs mt-1.5 font-medium">✓ Passwords match</p>
              )}
              {errors.confirmPassword && (
                <p className="text-red-500 text-xs mt-1.5 font-medium">{errors.confirmPassword}</p>
              )}
            </div>

            {errors.submit && (
              <div className="p-4 bg-red-500/10 border border-red-500/50 rounded-lg text-red-400 text-sm font-medium">
                {errors.submit}
              </div>
            )}

            <Button
              type="submit"
              disabled={
                isLoading ||
                !username ||
                username.length < 3 ||
                !fullName ||
                !password ||
                !confirmPassword ||
                checkingUsername ||
                usernameAvailable === false ||
                validatePassword(password).length > 0
              }
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium py-2.5"
            >
              {isLoading ? 'Creating account...' : 'Create Account'}
            </Button>
          </form>

          <div className="mt-6 text-center text-slate-400 text-sm">
            Already have an account?{' '}
            <Link href="/auth/login" className="text-blue-400 hover:text-blue-300 font-medium">
              Sign in
            </Link>
          </div>

          {/* Founder Credit */}
          <div className="mt-6 pt-4 border-t border-slate-700/50">
            <p className="text-xs text-slate-500 text-center">
              Founded by <span className="text-blue-400 font-medium">ANSH9BOSS</span>
            </p>
          </div>
        </div>
      </Card>
    </div>
  )
}
