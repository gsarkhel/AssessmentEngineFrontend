import { NextResponse } from 'next/server';
import { AuthLogger } from '../../../utils/authLogger.js';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit') || '50');
    const clear = searchParams.get('clear') === 'true';
    
    if (clear) {
      AuthLogger.clearLogs();
      return NextResponse.json({ 
        success: true, 
        message: 'Logs cleared' 
      });
    }
    
    const logs = AuthLogger.getLogs(limit);
    
    return NextResponse.json({
      success: true,
      logs: logs,
      totalLogs: logs.length,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    return NextResponse.json({
      error: 'Failed to get logs',
      message: error.message
    }, { status: 500 });
  }
}
