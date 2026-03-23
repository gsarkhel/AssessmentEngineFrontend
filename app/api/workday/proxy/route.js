import { NextResponse } from 'next/server';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const endpoint = searchParams.get('endpoint');
    
    if (!endpoint) {
      return NextResponse.json({ 
        error: 'missing_endpoint',
        message: 'Endpoint parameter is required' 
      }, { status: 400 });
    }

    // Get access token from cookies
    const accessToken = request.cookies.get('workday_access_token')?.value;
    
    if (!accessToken) {
      return NextResponse.json({ 
        error: 'no_access_token',
        message: 'No access token found' 
      }, { status: 401 });
    }

    // Check if token is expired
    const expiry = request.cookies.get('workday_token_expiry')?.value;
    if (expiry && Date.now() > parseInt(expiry)) {
      return NextResponse.json({ 
        error: 'token_expired',
        message: 'Access token has expired' 
      }, { status: 401 });
    }

    const baseUrl = process.env.WORKDAY_REST_API_ENDPOINT;
    const url = `${baseUrl}${endpoint}`;

    console.log(`🌐 Proxying Workday API call: ${url}`);

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
    });

    const data = await response.json();

    if (!response.ok) {
      console.error('❌ Workday API call failed:', data);
      return NextResponse.json({ 
        error: 'api_call_failed',
        message: 'Workday API call failed',
        details: data 
      }, { status: response.status });
    }

    console.log('✅ Workday API call successful');
    return NextResponse.json(data);

  } catch (error) {
    console.error('❌ Error in Workday proxy:', error);
    return NextResponse.json({ 
      error: 'proxy_error',
      message: 'Error making Workday API call' 
    }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const { searchParams } = new URL(request.url);
    const endpoint = searchParams.get('endpoint');
    
    if (!endpoint) {
      return NextResponse.json({ 
        error: 'missing_endpoint',
        message: 'Endpoint parameter is required' 
      }, { status: 400 });
    }

    // Get access token from cookies
    const accessToken = request.cookies.get('workday_access_token')?.value;
    
    if (!accessToken) {
      return NextResponse.json({ 
        error: 'no_access_token',
        message: 'No access token found' 
      }, { status: 401 });
    }

    // Check if token is expired
    const expiry = request.cookies.get('workday_token_expiry')?.value;
    if (expiry && Date.now() > parseInt(expiry)) {
      return NextResponse.json({ 
        error: 'token_expired',
        message: 'Access token has expired' 
      }, { status: 401 });
    }

    const body = await request.json();
    const baseUrl = process.env.WORKDAY_REST_API_ENDPOINT;
    const url = `${baseUrl}${endpoint}`;

    console.log(`🌐 Proxying Workday API POST call: ${url}`);

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify(body),
    });

    const data = await response.json();

    if (!response.ok) {
      console.error('❌ Workday API POST call failed:', data);
      return NextResponse.json({ 
        error: 'api_call_failed',
        message: 'Workday API POST call failed',
        details: data 
      }, { status: response.status });
    }

    console.log('✅ Workday API POST call successful');
    return NextResponse.json(data);

  } catch (error) {
    console.error('❌ Error in Workday proxy POST:', error);
    return NextResponse.json({ 
      error: 'proxy_error',
      message: 'Error making Workday API POST call' 
    }, { status: 500 });
  }
}
