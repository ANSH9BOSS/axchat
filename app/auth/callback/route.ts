import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
  // This is a placeholder callback route for future OAuth/email link flows
  // Currently using custom username/password auth, but this ensures proper routing
  
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get('code')
  
  if (code) {
    // If needed in the future for OAuth flows
    return NextResponse.redirect(new URL('/app', request.url))
  }
  
  return NextResponse.redirect(new URL('/', request.url))
}
