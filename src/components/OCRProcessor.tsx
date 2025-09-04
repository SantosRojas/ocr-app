import React, { useEffect, useState, useCallback } from 'react';
import Tesseract from 'tesseract.js';

interface Props {
  image: string;
}

interface OCRResult {
  text: string;
  confidence: number;
  method: string;
}

const OCRProcessor: React.FC<Props> = ({ image }) => {
  const [results, setResults] = useState<OCRResult[]>([]);
  const [progress, setProgress] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentMethod, setCurrentMethod] = useState<string>('');
  const [bestResult, setBestResult] = useState<string>('');

  // Configuraciones óptimas para diferentes tipos de texto
  const getOptimalConfigs = () => {
    return [
      {
        name: 'Texto General (Español)',
        config: {
          lang: 'spa',
          oem: 1, // LSTM engine
          psm: 6, // Uniform text block
        }
      },
      {
        name: 'Línea Única',
        config: {
          lang: 'spa',
          oem: 1,
          psm: 7, // Single text line
        }
      },
      {
        name: 'Palabra Aislada',
        config: {
          lang: 'spa',
          oem: 1,
          psm: 8, // Single word
        }
      }
    ];
  };

  const processWithConfig = useCallback(async (imageSource: string, configName: string, tessConfig: any): Promise<OCRResult> => {
    return new Promise((resolve, reject) => {
      Tesseract.recognize(
        imageSource,
        tessConfig.lang,
        {
          logger: (m) => {
            if (m.status === 'recognizing text') {
              setProgress(Math.round(m.progress * 100));
            }
          },
          ...tessConfig
        }
      ).then(({ data }) => {
        const cleanedText = cleanOCRText(data.text);
        resolve({
          text: cleanedText,
          confidence: data.confidence,
          method: configName
        });
      }).catch(reject);
    });
  }, []);
  // Función optimizada de limpieza de texto
  const cleanOCRText = (rawText: string): string => {
    let cleanedText = rawText;
    
    // Eliminar espacios en blanco excesivos y líneas vacías
    cleanedText = cleanedText
      .replace(/\s+/g, ' ')
      .replace(/^\s*[\r\n]/gm, '')
      .trim();
    
    // Correcciones de caracteres comúnmente mal reconocidos
    const corrections = [
      // Caracteres confundidos
      { pattern: /[\|\\]/g, replacement: 'I' },
      { pattern: /\{/g, replacement: '(' },
      { pattern: /\}/g, replacement: ')' },
      // En contextos de texto, números suelen ser letras
      { pattern: /\b0\b/g, replacement: 'O' },
      { pattern: /\b1\b/g, replacement: 'l' },
      
      // Correcciones de palabras comunes en español
      { pattern: /\bc[ao]n\b/gi, replacement: 'con' },
      { pattern: /\bd[ae]\b/gi, replacement: 'de' },
      { pattern: /\bl[ao]\b/gi, replacement: 'la' },
      { pattern: /\be[ln]\b/gi, replacement: 'el' },
      { pattern: /\bp[ao]r\b/gi, replacement: 'por' },
      { pattern: /\bqu[ae]\b/gi, replacement: 'que' },
      { pattern: /\bs[eu]\b/gi, replacement: 'se' },
      { pattern: /\by\s+/gi, replacement: 'y ' },
    ];
    
    // Aplicar correcciones
    corrections.forEach(({ pattern, replacement }) => {
      cleanedText = cleanedText.replace(pattern, replacement);
    });
    
    // Eliminar caracteres no deseados pero preservar acentos españoles
    cleanedText = cleanedText.replace(/[^\w\s.,;:!?¿¡()\[\]{}"'\-+/*=<>@#$%&áéíóúÁÉÍÓÚñÑüÜ]/g, '');
    
    return cleanedText.trim();
  };

  // Procesar imagen con múltiples configuraciones y seleccionar el mejor resultado
  const processImage = useCallback(async (imageSource: string) => {
    setIsProcessing(true);
    setProgress(0);
    setResults([]);
    setBestResult('');
    
    const configs = getOptimalConfigs();
    const results: OCRResult[] = [];
    
    try {
      // Procesar con cada configuración
      for (let i = 0; i < configs.length; i++) {
        const { name, config } = configs[i];
        setCurrentMethod(`${name} (${i + 1}/${configs.length})`);
        
        try {
          const result = await processWithConfig(imageSource, name, config);
          if (result.text.trim().length > 0) {
            results.push(result);
          }
        } catch (error) {
          console.warn(`Error con configuración ${name}:`, error);
        }
      }
      
      // Seleccionar el mejor resultado basado en confianza y longitud
      if (results.length > 0) {
        const bestResult = results.reduce((best, current) => {
          // Priorizar resultados con mayor confianza y texto más largo
          const bestScore = best.confidence + (best.text.length * 0.1);
          const currentScore = current.confidence + (current.text.length * 0.1);
          return currentScore > bestScore ? current : best;
        });
        
        setBestResult(bestResult.text);
        setResults(results.sort((a, b) => b.confidence - a.confidence));
      } else {
        setBestResult('No se pudo extraer texto de la imagen');
      }
      
    } catch (error) {
      console.error('Error procesando imagen:', error);
      setBestResult('Error al procesar la imagen');
    } finally {
      setIsProcessing(false);
      setCurrentMethod('');
    }
  }, [processWithConfig]);
  
  useEffect(() => {
    if (!image) return;
    processImage(image);
  }, [image, processImage]);

  return (
    <div className="ocr-processor">
      <h3>📝 Texto Extraído</h3>
      
      {isProcessing && (
        <div className="processing-status">
          <div className="progress-container">
            <div className="progress-bar" style={{ width: `${progress}%` }}></div>
          </div>
          <p className="processing-text">
            {currentMethod ? `Procesando: ${currentMethod}` : 'Inicializando...'}
            <span className="progress-percent">{progress}%</span>
          </p>
        </div>
      )}
      
      {!isProcessing && bestResult && (
        <>
          <div className="main-result">
            <h4>🏆 Mejor Resultado:</h4>
            <div className="result-text">
              {bestResult}
            </div>
            
            <div className="result-actions">
              <button 
                onClick={() => navigator.clipboard.writeText(bestResult)}
                className="btn-copy"
              >
                📋 Copiar Texto
              </button>
              
              <button 
                onClick={() => processImage(image)}
                className="btn-retry"
              >
                🔄 Reprocesar
              </button>
            </div>
          </div>
          
          {results.length > 1 && (
            <div className="alternative-results">
              <h4>🔍 Resultados Alternativos:</h4>
              {results.slice(0, 3).map((result, index) => (
                <div key={index} className="alternative-result">
                  <div className="result-header">
                    <span className="method-name">{result.method}</span>
                    <span className="confidence">Confianza: {result.confidence.toFixed(1)}%</span>
                  </div>
                  <div className="result-preview">
                    {result.text || 'Sin texto detectado'}
                  </div>
                  <button 
                    onClick={() => navigator.clipboard.writeText(result.text)}
                    className="btn-copy-alt"
                  >
                    Copiar
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      )}
      
      {!isProcessing && !bestResult && (
        <div className="no-results">
          <p>⚠️ No se pudo extraer texto de la imagen</p>
          <button 
            onClick={() => processImage(image)}
            className="btn-retry"
          >
            🔄 Intentar de Nuevo
          </button>
        </div>
      )}
    </div>
  );
};

export default OCRProcessor;
