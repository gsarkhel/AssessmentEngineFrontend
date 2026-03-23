// app/workday/callback/route.js
// 
// This route handles the callback at the path Okta is configured to use:
// https://assessmentengine.mediantlabs.com/workday/callback

import { NextResponse } from 'next/server';

// Helper function to get the correct base URL for redirects
function getBaseUrl(request) {
  if (process.env.NODE_ENV === 'production') {
    // ✅ Force production domain for live site
    return process.env.NEXT_PUBLIC_BASE_URL //|| 'https://assessmentengine.mediantlabs.com';
  }

  // For local dev, use environment variable or request headers
  if (process.env.NEXTAUTH_URL) {
    return process.env.NEXTAUTH_URL.replace(/\/$/, '');
  }

  const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
  const protocol =
    request.headers.get('x-forwarded-proto') ||
    (request.headers.get('x-forwarded-ssl') === 'on' ? 'https' : 'http');

  if (host) {
    return `${protocol}://${host}`;
  }

  try {
    const url = new URL(request.url);
    return `${url.protocol}//${url.host}`;
  } catch {
    return process.env.NEXT_PUBLIC_BASE_URL //|| 'https://assessmentengine.mediantlabs.com';
  }
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const error = searchParams.get('error');
  const error_description = searchParams.get('error_description');
  const state = searchParams.get('state');

  console.log('🔄 OAuth callback received at /workday/callback:', { 
    hasCode: !!code, 
    hasError: !!error, 
    error: error,
    errorDescription: error_description,
    hasState: !!state,
    url: request.url
  });

  // Get base URL for redirect
  const baseUrl = getBaseUrl(request);
  const apiCallbackUrl = new URL('/api/workday/callback', baseUrl);

  // For now, just redirect to the API callback to handle the OAuth flow
  
  if (code) apiCallbackUrl.searchParams.set('code', code);
  if (error) apiCallbackUrl.searchParams.set('error', error);
  if (error_description) apiCallbackUrl.searchParams.set('error_description', error_description);
  if (state) apiCallbackUrl.searchParams.set('state', state);
  
  console.log('🔄 Redirecting to API callback:', apiCallbackUrl.toString());
  
  return NextResponse.redirect(apiCallbackUrl);
}
