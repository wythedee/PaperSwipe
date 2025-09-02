import React, { useState, useEffect } from 'react';

interface SettingsPanelProps {
  onSave: (keywords: string, maxPapers: number) => void;
  onClose: () => void;
}

const SettingsPanel: React.FC<SettingsPanelProps> = ({ onSave, onClose }) => {
  const [keywords, setKeywords] = useState('');
  const [maxPapers, setMaxPapers] = useState(10);

  useEffect(() => {
    // Load settings from localStorage on mount
    const savedKeywords = localStorage.getItem('arxiv_keywords');
    const savedMaxPapers = localStorage.getItem('arxiv_max_papers');

    if (savedKeywords) {
      setKeywords(savedKeywords);
    }
    if (savedMaxPapers) {
      setMaxPapers(parseInt(savedMaxPapers, 10));
    }
  }, []);

  const handleSave = () => {
    localStorage.setItem('arxiv_keywords', keywords);
    localStorage.setItem('arxiv_max_papers', maxPapers.toString());
    onSave(keywords, maxPapers);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-gray-800 bg-opacity-75 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl p-8 w-full max-w-md">
        <h2 className="text-2xl font-bold mb-6 text-gray-800">Settings</h2>
        <div className="mb-4">
          <label htmlFor="keywords" className="block text-gray-700 text-sm font-bold mb-2">
            Keywords (comma-separated):
          </label>
          <input
            type="text"
            id="keywords"
            className="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:shadow-outline"
            value={keywords}
            onChange={(e) => setKeywords(e.target.value)}
            placeholder="e.g., machine learning, NLP, computer vision"
          />
        </div>
        <div className="mb-6">
          <label htmlFor="maxPapers" className="block text-gray-700 text-sm font-bold mb-2">
            Max Papers to Scrape:
          </label>
          <input
            type="number"
            id="maxPapers"
            className="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:shadow-outline"
            value={maxPapers}
            onChange={(e) => setMaxPapers(parseInt(e.target.value, 10))}
            min="1"
          />
        </div>
        <div className="flex justify-end space-x-4">
          <button
            onClick={onClose}
            className="bg-gray-300 hover:bg-gray-400 text-gray-800 font-bold py-2 px-4 rounded-full focus:outline-none focus:shadow-outline"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-full focus:outline-none focus:shadow-outline"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
};

export default SettingsPanel;
