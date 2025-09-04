import React, { useState } from 'react';
import CameraCapture from './components/CameraCapture';
import OCRProcessor from './components/OCRProcessor';
import './App.css';

const App: React.FC = () => {
  const [capturedImage, setCapturedImage] = useState<string | null>(null);

  const resetCapture = () => {
    setCapturedImage(null);
  };

  return (
    <div className="app">
      <header className="app-header">
        <h1>📷 Extractor de Texto OCR</h1>
        <p>Captura imágenes y extrae texto automáticamente con IA</p>
      </header>

      <main className="app-main">
        {!capturedImage ? (
          <div className="capture-section">
            <CameraCapture onCapture={setCapturedImage} />
          </div>
        ) : (
          <div className="results-section">
            <div className="captured-image">
              <h3>🖼️ Imagen Capturada</h3>
              <img 
                src={capturedImage} 
                alt="Imagen capturada para OCR" 
                className="captured-img"
              />
              <button onClick={resetCapture} className="btn-new-capture">
                📷 Capturar Nueva Imagen
              </button>
            </div>
            
            <OCRProcessor image={capturedImage} />
          </div>
        )}
      </main>

      <footer className="app-footer">
        <p>Powered by Tesseract.js • Optimizado para texto en español</p>
      </footer>
    </div>
  );
};

export default App;
