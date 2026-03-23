import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';

export async function GET(request, { params }) {
  try {
    // Check authentication
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { filename } = params;

    if (!filename) {
      return NextResponse.json({ error: 'No filename provided' }, { status: 400 });
    }

    // Validate filename format
    if (!filename.match(/^profile_\d+_\d+\.(svg|png|jpg|jpeg)$/)) {
      return NextResponse.json({ error: 'Invalid filename format' }, { status: 400 });
    }

    console.log(`Streaming profile picture:`, filename);

    // Get API base URL from environment
    const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "https://assessmentenginedev.mediantlabs.com";
    
    // Proxy request to backend API
    const backendUrl = `${API_BASE_URL}/api/media/stream/${filename}`;
    
    console.log(`Proxying to backend: ${backendUrl}`);
    
    // Fetch the image from the backend with authentication
    const response = await fetch(backendUrl, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${session.accessToken}`,
      },
    });

    if (!response.ok) {
      console.error(`Backend returned error: ${response.status} ${response.statusText}`);
      return NextResponse.json({ 
        error: 'Failed to stream file from backend',
        status: response.status 
      }, { status: response.status });
    }

    // Get the image data as a buffer
    const imageBuffer = await response.arrayBuffer();
    
    // Get content type from backend response or infer from filename
    const contentType = response.headers.get('content-type') || 
      (filename.endsWith('.png') ? 'image/png' :
       filename.endsWith('.jpg') || filename.endsWith('.jpeg') ? 'image/jpeg' :
       filename.endsWith('.svg') ? 'image/svg+xml' : 'application/octet-stream');

    // Return the image with proper headers
    return new NextResponse(imageBuffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
        'Content-Length': imageBuffer.byteLength.toString(),
      },
    });

  } catch (error) {
    console.error('Stream error:', error);
    return NextResponse.json({ 
      error: 'Failed to stream file',
      details: error.message 
    }, { status: 500 });
  }
}
