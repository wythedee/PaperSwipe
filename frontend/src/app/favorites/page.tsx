'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';

interface Paper {
  id: number;
  arxiv_id: string;
  title: string;
  authors: string;
  published_date: string;
  pdf_url: string;
}

export default function FavoritesPage() {
  const [papers, setPapers] = useState<Paper[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchFavorites = async () => {
      setLoading(true);
      try {
        const response = await fetch('http://127.0.0.1:8002/papers/all?is_favorite=true', { cache: 'no-store' });
        const data = await response.json();
        setPapers(data);
      } catch (error) {
        console.error("Failed to fetch favorite papers:", error);
      }
      setLoading(false);
    };

    fetchFavorites();

    const handleFocus = () => {
        fetchFavorites();
    };

    window.addEventListener('focus', handleFocus);

    return () => {
        window.removeEventListener('focus', handleFocus);
    };
  }, []);

  return (
    <div className="min-h-screen bg-secondary text-foreground p-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex justify-between items-center mb-8">
            <h1 className="text-4xl font-extrabold text-yellow-400">Favorites</h1>
            <Link href="/" className="text-gray-300 hover:text-white bg-gray-800 px-4 py-2 rounded-full">← Back to Swipe</Link>
        </div>
        
        {loading ? (
          <p>Loading favorites...</p>
        ) : papers.length > 0 ? (
          <div className="space-y-4">
            {papers.map((paper) => (
              <div key={paper.id} className="bg-gray-800 p-4 rounded-lg shadow-lg">
                <a href={paper.pdf_url} target="_blank" rel="noopener noreferrer" className="text-xl font-bold text-yellow-400 hover:underline">{paper.title}</a>
                <p className="text-sm text-gray-400 mt-1">{paper.authors} - {new Date(paper.published_date).toLocaleDateString()}</p>
              </div>
            ))}
          </div>
        ) : (
          <p>You haven't favorited any papers yet.</p>
        )}
      </div>
    </div>
  );
}
