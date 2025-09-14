'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import PaperCard from './PaperCard';
import SettingsPanel from './SettingsPanel';
import CoverCard from './CoverCard';

interface Paper {
  id: number;
  arxiv_id: string;
  title: string;
  authors: string;
  summary: string;
  pdf_url: string;
  published_date: string;
  ai_summary: string | null;
  liked: boolean;
  read: boolean;
  is_favorite: boolean;
}

export default function MainAppContent() {
  const [papers, setPapers] = useState<Paper[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isScraping, setIsScraping] = useState(false);
  const [swipeAnimationClass, setSwipeAnimationClass] = useState('');
  const [deckAnimationClass, setDeckAnimationClass] = useState('');
  const [incomingCardAnimationClass, setIncomingCardAnimationClass] = useState('animate-deck-enter');
  const [showSettings, setShowSettings] = useState(false);
  const [showCoverCard, setShowCoverCard] = useState(true);
  const [hasInteracted, setHasInteracted] = useState(false);

  const currentPaper = papers[currentIndex];

  const fetchPapers = useCallback(async (isRetry = false) => {
    console.log("fetchPapers called. isRetry:", isRetry);
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('http://127.0.0.1:8002/papers/', { cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
      
      const data = await response.json();
      console.log("API response data:", data);

      if (Array.isArray(data) && data.length > 0) {
        setPapers(data);
        setCurrentIndex(0);
        localStorage.setItem('arxivPapers', JSON.stringify(data));
        setIsScraping(false); // Found papers, stop scraping state
        console.log("Papers found, isScraping set to false.");
      } else if (data.message === 'all_read' || (Array.isArray(data) && data.length === 0)) {
        // If all papers are read or no papers are returned, assume scraping is needed
        setIsScraping(true);
        setPapers([]); // Clear papers while scraping
        console.log("No papers or all_read message, isScraping set to true.");
      }
    } catch (e: any) {
      console.error("Error fetching papers:", e);
      setError(e.message);
      setIsScraping(false); // Stop scraping state on error
    } finally {
      setLoading(false);
      console.log("fetchPapers finished. Current isScraping:", isScraping);
    }
  }, []);

  useEffect(() => {
    if (!hasInteracted) {
      setShowCoverCard(true);
    }
    
    // Initial fetch on mount or when hasInteracted changes
    fetchPapers(); 

    let scrapingInterval: NodeJS.Timeout | undefined;

    if (isScraping) {
      console.log("Starting scraping interval...");
      scrapingInterval = setInterval(() => {
        console.log("Polling for new papers...");
        fetchPapers(true); // Pass true to indicate it's a retry
      }, 5000);
    } else {
      console.log("Not in scraping state, clearing interval if any.");
      if (scrapingInterval) {
        clearInterval(scrapingInterval);
        scrapingInterval = undefined;
      }
    }

    return () => {
      console.log("Cleaning up interval.");
      if (scrapingInterval) {
        clearInterval(scrapingInterval);
      }
    };
  }, [fetchPapers, hasInteracted, isScraping]);

  useEffect(() => {
    if (currentPaper) {
      fetchImageUrls(currentPaper.id);
    }
  }, [currentPaper]);

  useEffect(() => {
    if (!loading && papers.length > 0 && !showCoverCard) {
        setDeckAnimationClass('animate-deck-enter');
        const timer = setTimeout(() => setDeckAnimationClass(''), 400);
        return () => clearTimeout(timer);
    }
  }, [loading, papers.length, showCoverCard]);

  const fetchImageUrls = async (paperId: number) => {
    try {
      const response = await fetch(`http://127.0.0.1:8002/papers/${paperId}/images`);
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
      const data: string[] = await response.json();
      setImageUrls(data);
    } catch (e: any) {
      console.error(`Failed to fetch images for paper ${paperId}:`, e);
      setImageUrls([]);
    }
  };

  const moveToNextPaper = useCallback(() => {
    setImageUrls([]);
    setSwipeAnimationClass('');
    setIncomingCardAnimationClass('animate-deck-enter');

    const nextIndex = currentIndex + 1;

    if (nextIndex < papers.length) {
      setCurrentIndex(nextIndex);
    } else {
      // All papers in the current batch have been reviewed
      // Trigger a fetch for new papers, which might initiate scraping
      console.log("Current batch finished, fetching next batch...");
      fetchPapers();
    }

    const timer = setTimeout(() => setIncomingCardAnimationClass(''), 400);
    return () => clearTimeout(timer);
  }, [currentIndex, papers.length, fetchPapers]);

  const updatePaperLikedStatus = async (paperId: number, liked: boolean, direction: 'left' | 'right') => {
    setSwipeAnimationClass(direction === 'left' ? 'animate-slide-left' : 'animate-slide-right');
    try {
      await fetch(`http://127.0.0.1:8002/papers/${paperId}/like?liked=${liked}`, { method: 'PATCH' });
    } catch (e: any) {
      console.error(`Failed to update liked status for paper ${paperId}:`, e);
    } finally {
      setTimeout(moveToNextPaper, 400);
    }
  };

  const handleToggleFavorite = async (paperId: number) => {
    const paper = papers.find(p => p.id === paperId);
    if (!paper) return;
    const newStatus = !paper.is_favorite;
    try {
      await fetch(`http://127.0.0.1:8002/papers/${paperId}/favorite?status=${newStatus}`, { method: 'PATCH' });
      setPapers(papers.map(p => p.id === paperId ? { ...p, is_favorite: newStatus } : p));
    } catch (e: any) {
      console.error(`Failed to update favorite status for paper ${paperId}:`, e);
    }
  };

  const handleKeyPress = useCallback((event: KeyboardEvent) => {
    if (showCoverCard) {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        setShowCoverCard(false);
        setHasInteracted(true);
      }
      return;
    }
    if (!currentPaper) return;
    if (event.key === 'ArrowLeft') updatePaperLikedStatus(currentPaper.id, false, 'left');
    else if (event.key === 'ArrowRight') updatePaperLikedStatus(currentPaper.id, true, 'right');
  }, [currentPaper, updatePaperLikedStatus, showCoverCard, setHasInteracted]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [handleKeyPress]);

  const renderContent = () => {
    if (showCoverCard) {
      return (
        <div className="h-full w-full flex items-center justify-center">
          <CoverCard />
        </div>
      );
    }
    if (isScraping) return <div className="flex items-center justify-center h-full w-full"><p className="text-lg text-black font-bold">Scraping the latest papers from Arxiv, please wait...</p></div>;
    if (loading) return (
      <div className="flex items-center justify-center h-full w-full">
        <div className="bg-white rounded-lg shadow-lg p-8">
          <p className="text-lg text-black font-bold">Loading papers...</p>
        </div>
      </div>
    );
    if (!currentPaper) return <div className="text-center"><p className="text-lg text-gray-100">You've reviewed all available papers for now!</p></div>;

    return (
      <div className={`${swipeAnimationClass} ${deckAnimationClass} ${incomingCardAnimationClass} h-full w-full flex items-center justify-center`}>
        <PaperCard
          paperId={currentPaper.id}
          title={currentPaper.title}
          authors={`${currentPaper.authors} • ${new Date(currentPaper.published_date).toLocaleDateString()}`}
          summary={currentPaper.summary}
          aiSummary={currentPaper.ai_summary}
          pdfUrl={currentPaper.pdf_url}
          imageUrls={imageUrls}
          isFavorite={currentPaper.is_favorite}
          onLike={() => updatePaperLikedStatus(currentPaper.id, true, 'right')}
          onDislike={() => updatePaperLikedStatus(currentPaper.id, false, 'left')}
          onToggleFavorite={() => handleToggleFavorite(currentPaper.id)}
        />
      </div>
    );
  };

  return (
    <main className="h-screen w-screen flex flex-col bg-secondary overflow-hidden">
      <header className="flex-shrink-0 w-full max-w-7xl mx-auto px-4 sm:px-6 md:px-8 py-3">
        <div className="flex justify-between items-center">
            <h1 className="text-3xl font-extrabold text-yellow-400">PaperSwipe</h1>
            <div className="flex items-center space-x-4">
            <Link href="/favorites" className="text-yellow-400 hover:text-yellow-500 font-bold py-2 px-4 rounded-full bg-gray-800 shadow-md transition-colors">Favorites</Link>
            <button onClick={() => setShowSettings(true)} className="bg-gray-300 hover:bg-gray-400 text-gray-800 font-bold py-2 px-4 rounded-full shadow-md">Settings</button>
            </div>
        </div>
      </header>

      <div className="flex-grow w-full p-4 sm:p-6 md:p-8 overflow-hidden">
        {renderContent()}
      </div>

      {showSettings && <SettingsPanel onSave={() => {}} onClose={() => setShowSettings(false)} />}
    </main>
  );
}
