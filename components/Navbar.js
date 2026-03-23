import Link from 'next/link';

export default function Navbar() {
  return (
    <nav className="bg-blue-600 p-4">
      <div className="container mx-auto flex justify-between items-center">
        <Link href="/" className="text-white text-xl font-bold">
        Assessment Engine
        </Link>
        <div className="space-x-4">
          <Link href="/" className="text-white">Home</Link>
          <Link href="/dashboard" className="text-white">Dashboard</Link>
        </div>
      </div>
    </nav>
  );
}
