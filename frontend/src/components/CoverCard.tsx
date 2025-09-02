import React from 'react';

const CoverCard: React.FC = () => {
  return (
    <div className="relative bg-white rounded-xl shadow-2xl p-6 w-full max-w-6xl flex flex-col h-full overflow-hidden border border-gray-200 items-center justify-center">
      <h2 className="text-6xl font-extrabold text-yellow-400 mb-8 animate-fade-in font-sans">PaperSwipe</h2>
      <p className="text-3xl font-bold text-black animate-fade-in-delay font-sans">Press ⬅️ (Dislike) or ➡️ (Like) to start reading</p>
    </div>
  );
};

export default CoverCard;