import { NextResponse } from 'next/server';

export async function GET() {
  // Return environment variable status (without sensitive values)
  return NextResponse.json({
    NEXTAUTH_URL: process.env.NEXTAUTH_URL || 'NOT SET',
    NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET ? 'SET' : 'NOT SET',
    NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL || 'NOT SET',
    NODE_ENV: process.env.NODE_ENV || 'NOT SET',
    // Check if we're behind a proxy
    hasXForwardedHost: process.env.VERCEL ? 'VERCEL' : 'NOT VERCEL',
    // Production check
    isProduction: process.env.NODE_ENV === 'production',
  }, {
    headers: {
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    }
  });
}

