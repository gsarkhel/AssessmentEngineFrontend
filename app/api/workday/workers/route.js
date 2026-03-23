import { NextResponse } from 'next/server';
import workdayApiClient from '../../../utils/workdayApiClient';

export async function GET(request) {
  try {
    // Use the WorkdayApiClient to get workers data
    const workers = await workdayApiClient.getUsers();
    
    return NextResponse.json({
      workers: workers.data || [],
      success: true
    });

  } catch (error) {
    console.error('❌ Error fetching workers:', error);
    
    // If it's an authentication error, return 401
    if (error.message.includes('No refresh token available')) {
      return NextResponse.json({ 
        error: 'Authentication required. Please log in again.',
        code: 'AUTH_REQUIRED'
      }, { status: 401 });
    }
    
    return NextResponse.json({ 
      error: 'Failed to fetch workers data',
      details: error.message 
    }, { status: 500 });
  }
} 