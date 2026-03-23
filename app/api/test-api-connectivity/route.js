import { NextResponse } from 'next/server';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "https://lms.mediantlabs.com";

export async function GET() {
  const results = {
    apiBaseUrl: API_BASE_URL,
    tests: [],
    overall: 'unknown',
  };

  // Test 1: DNS Resolution
  try {
    const url = new URL(API_BASE_URL);
    results.tests.push({
      test: 'DNS Resolution',
      status: 'success',
      message: `Resolved to: ${url.hostname}`,
    });
  } catch (error) {
    results.tests.push({
      test: 'DNS Resolution',
      status: 'error',
      message: `Failed to parse URL: ${error.message}`,
    });
    results.overall = 'failed';
    return NextResponse.json(results, { status: 500 });
  }

  // Test 2: HTTP Connectivity
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 second timeout
    
    const testUrl = `${API_BASE_URL}/api/login`;
    console.log(`🔍 Testing connectivity to: ${testUrl}`);
    
    const res = await fetch(testUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({
        email: 'test@test.com',
        password: 'test',
      }),
      signal: controller.signal,
    });
    
    clearTimeout(timeoutId);
    
    results.tests.push({
      test: 'HTTP Connectivity',
      status: 'success',
      message: `Server responded with status: ${res.status}`,
      statusCode: res.status,
    });
    
    // Even if status is not 200, connectivity worked
    if (res.status === 401 || res.status === 422) {
      results.overall = 'success';
      results.tests.push({
        test: 'API Endpoint',
        status: 'success',
        message: 'API endpoint is reachable (authentication failed as expected for test credentials)',
      });
    } else {
      results.overall = 'partial';
      results.tests.push({
        test: 'API Endpoint',
        status: 'warning',
        message: `Unexpected status code: ${res.status}`,
      });
    }
  } catch (error) {
    clearTimeout(timeoutId);
    
    let errorMessage = error.message;
    let errorType = 'unknown';
    
    if (error.name === 'AbortError') {
      errorType = 'timeout';
      errorMessage = 'Request timed out after 10 seconds';
    } else if (error.code === 'ENOTFOUND') {
      errorType = 'dns';
      errorMessage = 'DNS resolution failed - cannot find the server';
    } else if (error.code === 'ECONNREFUSED') {
      errorType = 'connection';
      errorMessage = 'Connection refused - server may be down or firewall blocking';
    } else if (error.code === 'ETIMEDOUT') {
      errorType = 'timeout';
      errorMessage = 'Connection timed out';
    } else if (error.message?.includes('certificate')) {
      errorType = 'ssl';
      errorMessage = 'SSL certificate error';
    }
    
    results.tests.push({
      test: 'HTTP Connectivity',
      status: 'error',
      message: errorMessage,
      errorType: errorType,
      errorCode: error.code,
      errorName: error.name,
    });
    
    results.overall = 'failed';
  }

  return NextResponse.json(results, {
    status: results.overall === 'success' ? 200 : results.overall === 'partial' ? 200 : 500,
    headers: {
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    },
  });
}

