import React, { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { TransformWrapper, TransformComponent } from 'react-zoom-pan-pinch';

interface PaperCardProps {
  title: string;
  authors: string;
  summary: string; // Kept for AI context, not displayed
  aiSummary: string | null;
  pdfUrl: string;
  imageUrls: string[];
  isFavorite: boolean;
  onLike: () => void;
  onDislike: () => void;
  onToggleFavorite: () => void;
  paperId: number; // Pass paperId for AI Q&A
}

interface ChatMessage {
  role: 'user' | 'ai';
  content: string;
}

const AiSummaryDisplay = ({ jsonString }: { jsonString: string | null }) => {
    if (!jsonString) return <p className="text-gray-600">AI精读分析不可用。</p>;

    try {
        const data = JSON.parse(jsonString);
        if (data.error) return <p className="text-red-600">AI精读出错: {data.error}</p>;

        const sections = [
            { title: "研究背景", content: data.research_background, detail: false },
            { title: "现有方法的不足", content: data.shortcomings_of_previous_methods, detail: true },
            { title: "本文方法的优势", content: data.advantages_of_proposed_method, detail: true },
            { title: "方法设计概要", content: data.method_summary, detail: false },
            { title: "实验效果", content: data.experiment_results, detail: false },
            { title: "洞察与未来", content: data.insights, detail: true },
        ];

        return (
            <div className="prose prose-sm max-w-none text-gray-800">
                <h3 className="text-lg font-bold mb-3 border-b pb-1">AI 精读</h3>
                {sections.map((sec, index) => (
                    <div key={index} className="mb-4">
                        <h4 className={`font-semibold mb-1 ${sec.detail ? 'text-gray-800' : 'text-gray-600'}`}>{sec.title}</h4>
                        <div className={`pl-3 text-gray-700 border-l-4 ${sec.detail ? 'border-yellow-500' : 'border-gray-300'}`}>
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                {sec.content || 'N/A'}
                            </ReactMarkdown>
                        </div>
                    </div>
                ))}
            </div>
        );
    } catch (error) {
        return <p className="text-red-600">解析AI总结时出错。</p>;
    }
};

const PaperCard: React.FC<PaperCardProps> = ({ paperId, title, authors, summary, aiSummary, pdfUrl, imageUrls, isFavorite, onLike, onDislike, onToggleFavorite }) => {
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [isImageModalOpen, setIsImageModalOpen] = useState(false);
  const [showFullChat, setShowFullChat] = useState(false);
  const [isAnimatingFavorite, setIsAnimatingFavorite] = useState(false);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [currentQuestion, setCurrentQuestion] = useState('');
  const [isAnswering, setIsAnswering] = useState(false);
  const chatContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setCurrentImageIndex(0);
    setChatHistory([]); // Clear chat history when paper changes
    setCurrentQuestion(''); // Clear previous question
  }, [imageUrls, paperId]); // Depend on paperId to reset chat

  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [chatHistory]);

  const handlePrevImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentImageIndex((prevIndex) => (prevIndex === 0 ? imageUrls.length - 1 : prevIndex - 1));
  };

  const handleNextImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentImageIndex((prevIndex) => (prevIndex === imageUrls.length - 1 ? 0 : prevIndex + 1));
  };

  const handleOpenImageModal = () => {
    if (imageUrls && imageUrls.length > 0) {
        setIsImageModalOpen(true);
    }
  }

  const handleFavoriteClick = () => {
    setIsAnimatingFavorite(true);
    onToggleFavorite(); // Call the prop function
    setTimeout(() => setIsAnimatingFavorite(false), 500); // Animation duration
  };

  const handleAskQuestion = async () => {
    if (!currentQuestion.trim()) return;

    const userMessage: ChatMessage = { role: 'user', content: currentQuestion };
    setChatHistory((prev) => [...prev, userMessage]);
    setCurrentQuestion('');
    setIsAnswering(true);

    try {
      const response = await fetch(`http://127.0.0.1:8002/papers/${paperId}/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: userMessage.content, chat_history: chatHistory }),
      });
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
      const data = await response.json();
      const aiMessage: ChatMessage = { role: 'ai', content: data.answer };
      setChatHistory((prev) => [...prev, aiMessage]);
    } catch (e: any) {
      console.error(`Failed to get AI answer: ${e}`);
      const errorMessage: ChatMessage = { role: 'ai', content: `Error: ${e.message}` };
      setChatHistory((prev) => [...prev, errorMessage]);
    } finally {
      setIsAnswering(false);
    }
  };

  const renderImageCarousel = () => {
    const hasImages = imageUrls && imageUrls.length > 0;
    return (
        <div 
            className={`w-2/5 flex-shrink-0 rounded-lg flex items-center justify-center relative overflow-hidden ${hasImages ? 'bg-black cursor-pointer' : 'bg-gray-100'}`}
            onClick={handleOpenImageModal}
        >
        {hasImages ? (
          <>
            <img 
              src={`http://127.0.0.1:8002${imageUrls[currentImageIndex]}`}
              alt={`Paper image ${currentImageIndex + 1}`}
              className="object-contain w-full h-full"
            />
            {imageUrls.length > 1 && (
              <>
                <button onClick={handlePrevImage} className="absolute left-2 top-1/2 -translate-y-1/2 bg-black bg-opacity-50 text-white rounded-full p-2 hover:bg-opacity-75 z-10">&#10094;</button>
                <button onClick={handleNextImage} className="absolute right-2 top-1/2 -translate-y-1/2 bg-black bg-opacity-50 text-white rounded-full p-2 hover:bg-opacity-75 z-10">&#10095;</button>
                <div className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-black bg-opacity-70 text-white text-xs rounded-full px-2 py-1">{currentImageIndex + 1} / {imageUrls.length}</div>
              </>
            )}
          </>
        ) : (
          <div className="text-center text-gray-500">
            <svg xmlns="http://www.w3.org/2000/svg" className="mx-auto h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
            <p className="mt-2 text-sm font-semibold">No Images Found</p>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
        <div className="relative bg-white rounded-xl shadow-2xl p-6 w-full max-w-6xl flex flex-col h-full overflow-hidden border border-gray-200">
            <button onClick={handleFavoriteClick} className={`absolute top-4 right-4 text-yellow-400 hover:text-yellow-500 transition-colors z-10 ${isAnimatingFavorite ? 'animate-pulse' : ''}`}>
                <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" viewBox="0 0 24 24" fill={isFavorite ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.364 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.196-1.538-1.118l1.518-4.674a1 1 0 00-.364-1.118L2.28 9.424c-.783-.57-.38-1.81.588-1.81h4.914a1 1 0 00.95-.69l1.519-4.674z" />
                </svg>
            </button>
            <div className="flex-grow flex flex-row space-x-6 overflow-hidden">
                {/* Left Side: Text Content */}
                <div className="flex-grow w-3/5 flex flex-col overflow-hidden relative">
                    {showFullChat ? (
                        <div className="flex-grow flex flex-col overflow-hidden p-4">
                            <button onClick={() => setShowFullChat(false)} className="absolute top-0 right-0 text-gray-500 hover:text-gray-700 p-2 z-10">返回摘要</button>
                            <h2 className="text-2xl font-bold mb-4 text-gray-800">AI Chat</h2>
                            <div className="flex-grow overflow-y-auto custom-scrollbar mb-4 p-2 bg-gray-100 rounded-md border border-gray-200" ref={chatContainerRef}>
                                {/* Display AI Summary as initial context */}
                                <div className="mb-4 p-2 bg-yellow-50 border-l-4 border-yellow-400 text-sm text-gray-700 rounded-r-md">
                                    <h4 className="font-semibold mb-1">AI 精读上下文:</h4>
                                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                        {aiSummary ? JSON.parse(aiSummary).research_background + ' ' + JSON.parse(aiSummary).shortcomings_of_previous_methods + ' ' + JSON.parse(aiSummary).advantages_of_proposed_method + ' ' + JSON.parse(aiSummary).method_summary + ' ' + JSON.parse(aiSummary).experiment_results + ' ' + JSON.parse(aiSummary).insights : 'N/A'}
                                    </ReactMarkdown>
                                </div>
                                {chatHistory.map((msg, index) => (
                                    <div key={index} className={`mb-2 ${msg.role === 'user' ? 'text-right' : 'text-left'}`}>
                                        <span className={`inline-block p-2 rounded-lg ${msg.role === 'user' ? 'bg-blue-500 text-white' : 'bg-gray-200 text-gray-800'}`}>
                                            <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
                                        </span>
                                    </div>
                                ))}
                                {isAnswering && (
                                    <div className="text-left mb-2">
                                        <span className="inline-block p-2 rounded-lg bg-gray-200 text-gray-800 animate-pulse">AI is thinking...</span>
                                    </div>
                                )}
                            </div>
                            <textarea
                                className="w-full p-2 border border-gray-300 rounded-md resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
                                rows={2}
                                placeholder="Ask your question..."
                                value={currentQuestion}
                                onChange={(e) => setCurrentQuestion(e.target.value)}
                                onKeyPress={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleAskQuestion(); } }}
                            ></textarea>
                            <button
                                onClick={handleAskQuestion}
                                disabled={isAnswering || !currentQuestion.trim()}
                                className="mt-2 bg-blue-500 text-white font-bold py-2 px-4 rounded-full shadow-md hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {isAnswering ? 'Sending...' : 'Send'}
                            </button>
                        </div>
                    ) : (
                        <>
                            <h1 className="text-2xl sm:text-3xl font-extrabold mb-2 text-center text-gray-900 leading-tight">{title}</h1>
                            <p className="text-sm text-gray-600 mb-4 text-center font-medium">{authors}</p>
                            <div className="flex-grow overflow-y-auto pr-2 custom-scrollbar">
                                <AiSummaryDisplay jsonString={aiSummary} />
                            </div>
                        </>
                    )}
                </div>
                {/* Right Side: Image Carousel */}
                {renderImageCarousel()}
            </div>
            <div className="flex items-center justify-between mt-6 pt-4 border-t relative">
                <a href={pdfUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline font-semibold">View PDF</a>
                <div className="flex space-x-12 justify-center flex-grow">
                    <button onClick={onDislike} className="px-20 py-3 bg-gray-800 text-white rounded-full text-lg font-bold shadow-lg hover:bg-gray-900 transition-all duration-200 transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-gray-800 focus:ring-opacity-75">Dislike</button>
                    <button onClick={onLike} className="px-20 py-3 bg-yellow-500 text-gray-900 rounded-full text-lg font-bold shadow-lg hover:bg-yellow-600 transition-all duration-200 transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-yellow-500 focus:ring-opacity-75">Like</button>
                </div>
            </div>
            <button
                onClick={() => setShowFullChat(!showFullChat)}
                className="absolute bottom-4 right-4 bg-blue-500 text-white p-2 rounded-full shadow-md hover:bg-blue-600 transition-colors z-20"
                aria-label="Ask AI"
            >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8.228 9.228a4.5 4.5 0 017.542 0m0 0l-2.828 2.828m2.828-2.828L17.6 16.4M6 18H4a2 2 0 01-2-2V6a2 2 0 012-2h12a2 2 0 012 2v8a2 2 0 01-2 2h-3.586l-2.586 2.586a1 1 0 01-1.414 0L9.586 18H6z" />
                </svg>
            </button>
        </div>

        {isImageModalOpen && (
            <div className="fixed inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50 animate-fade-in-scale-up" onClick={() => setIsImageModalOpen(false)}>
                <TransformWrapper initialScale={1} minScale={0.5} maxScale={15} wheel={{ step: 0.4 }} doubleClick={{ disabled: true }} limitToBounds={false} panning={{ velocityDisabled: false }}>
                    <TransformComponent>
                        <img src={`http://127.0.0.1:8002${imageUrls[currentImageIndex]}`} alt={`Paper image ${currentImageIndex + 1}`} className="max-w-[90vw] max-h-[90vh] object-contain shadow-2xl" onClick={(e) => e.stopPropagation()} />
                    </TransformComponent>
                </TransformWrapper>
                <button onClick={() => setIsImageModalOpen(false)} className="absolute top-4 right-4 text-white text-4xl font-bold hover:text-gray-300">&times;</button>
                 {imageUrls.length > 1 && (
                    <>
                        <button onClick={handlePrevImage} className="absolute left-5 top-1/2 -translate-y-1/2 bg-black bg-opacity-50 text-white rounded-full p-4 text-2xl hover:bg-opacity-75">&#10094;</button>
                        <button onClick={handleNextImage} className="absolute right-5 top-1/2 -translate-y-1/2 bg-black bg-opacity-50 text-white rounded-full p-4 text-2xl hover:bg-opacity-75">&#10095;</button>
                    </>
                )}
            </div>
        )}

        
    </>
  );
};

export default PaperCard;
