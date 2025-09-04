import React, { useRef, useState } from 'react';

interface Props {
  onCapture: (image: string) => void;
}

const CameraCapture: React.FC<Props> = ({ onCapture }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [showFrame, setShowFrame] = useState(true);
  const [frameSize, setFrameSize] = useState({ width: 300, height: 150 });
  const [framePosition, setFramePosition] = useState({ x: 0, y: 0 });
  const [isResizing, setIsResizing] = useState(false);
  const [isDraggingFrame, setIsDraggingFrame] = useState(false);
  const [frameDragStart, setFrameDragStart] = useState({ x: 0, y: 0 });

  const startCamera = async () => {
    try {
      // Solicitar la cámara trasera si está disponible (mejor para documentos)
      const constraints = {
        video: {
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          facingMode: { ideal: 'environment' }, // Cámara trasera preferida
          focusMode: { ideal: 'continuous' }
        }
      };
      
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (error) {
      console.warn('No se pudo acceder a la cámara trasera, usando la frontal:', error);
      // Fallback a cualquier cámara disponible
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    }
  };

  // Funciones de zoom y centrado
  const handleZoomIn = () => {
    setZoom(prev => Math.min(prev + 0.2, 3));
  };

  const handleZoomOut = () => {
    setZoom(prev => Math.max(prev - 0.2, 0.5));
  };

  const resetZoomAndPan = () => {
    setZoom(1);
    setPanX(0);
    setPanY(0);
  };

  // Funciones de arrastrar para centrar
  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    setDragStart({
      x: e.clientX - panX,
      y: e.clientY - panY
    });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    
    const newPanX = e.clientX - dragStart.x;
    const newPanY = e.clientY - dragStart.y;
    
    // Limitar el paneo basado en el zoom
    const maxPan = 100 * zoom;
    setPanX(Math.max(-maxPan, Math.min(maxPan, newPanX)));
    setPanY(Math.max(-maxPan, Math.min(maxPan, newPanY)));
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // Touch events para dispositivos móviles
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      setIsDragging(true);
      setDragStart({
        x: e.touches[0].clientX - panX,
        y: e.touches[0].clientY - panY
      });
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging || e.touches.length !== 1) return;
    
    const newPanX = e.touches[0].clientX - dragStart.x;
    const newPanY = e.touches[0].clientY - dragStart.y;
    
    const maxPan = 100 * zoom;
    setPanX(Math.max(-maxPan, Math.min(maxPan, newPanX)));
    setPanY(Math.max(-maxPan, Math.min(maxPan, newPanY)));
  };

  const handleTouchEnd = () => {
    setIsDragging(false);
  };

  // Funciones para el marco de enfoque
  const toggleFrame = () => {
    setShowFrame(!showFrame);
  };

  const adjustFrameSize = (size: 'small' | 'medium' | 'large') => {
    const sizes = {
      small: { width: 200, height: 100 },
      medium: { width: 300, height: 150 },
      large: { width: 400, height: 200 }
    };
    setFrameSize(sizes[size]);
  };

  const centerFrame = () => {
    setFramePosition({ x: 0, y: 0 });
  };

  // Funciones para arrastrar el marco
  const handleFrameMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFrame(true);
    setFrameDragStart({
      x: e.clientX - framePosition.x,
      y: e.clientY - framePosition.y
    });
  };

  const handleFrameMouseMove = (e: React.MouseEvent) => {
    if (!isDraggingFrame) return;
    
    const newX = e.clientX - frameDragStart.x;
    const newY = e.clientY - frameDragStart.y;
    
    // Limitar el movimiento del marco dentro del contenedor
    const maxX = 150;
    const maxY = 100;
    
    setFramePosition({
      x: Math.max(-maxX, Math.min(maxX, newX)),
      y: Math.max(-maxY, Math.min(maxY, newY))
    });
  };

  const handleFrameMouseUp = () => {
    setIsDraggingFrame(false);
  };


  // Aplicar filtro de nitidez específico para texto
  const applySharpenFilter = (data: Uint8ClampedArray, width: number, height: number) => {
    const tempData = new Uint8ClampedArray(data.length);
    for (let i = 0; i < data.length; i++) {
      tempData[i] = data[i];
    }
    
    // Kernel de nitidez optimizado para texto
    const kernel = [
       0, -1,  0,
      -1,  5, -1,
       0, -1,  0
    ];
    
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        let sum = 0;
        let kernelIndex = 0;
        
        for (let ky = -1; ky <= 1; ky++) {
          for (let kx = -1; kx <= 1; kx++) {
            const pixelPos = ((y + ky) * width + (x + kx)) * 4;
            sum += tempData[pixelPos] * kernel[kernelIndex];
            kernelIndex++;
          }
        }
        
        const pixelIndex = (y * width + x) * 4;
        const sharpened = Math.min(255, Math.max(0, sum));
        data[pixelIndex] = sharpened;
        data[pixelIndex + 1] = sharpened;
        data[pixelIndex + 2] = sharpened;
      }
    }
  };

  // Mejorar contraste específicamente para texto negro sobre blanco
  const enhanceTextContrast = (data: Uint8ClampedArray, width: number, height: number) => {
    // Calcular histograma para determinar niveles óptimos
    const histogram = new Array(256).fill(0);
    for (let i = 0; i < data.length; i += 4) {
      histogram[data[i]]++;
    }
    
    // Encontrar picos en el histograma (texto y fondo)
    let textLevel = 0;
    let backgroundLevel = 255;
    let maxTextCount = 0;
    let maxBgCount = 0;
    
    // Buscar el pico más alto en la zona oscura (texto)
    for (let i = 0; i < 128; i++) {
      if (histogram[i] > maxTextCount) {
        maxTextCount = histogram[i];
        textLevel = i;
      }
    }
    
    // Buscar el pico más alto en la zona clara (fondo)
    for (let i = 128; i < 256; i++) {
      if (histogram[i] > maxBgCount) {
        maxBgCount = histogram[i];
        backgroundLevel = i;
      }
    }
    
    // Aplicar corrección de contraste adaptativa
    const midpoint = (textLevel + backgroundLevel) / 2;
    const range = backgroundLevel - textLevel;
    const factor = range > 50 ? 2.5 : 3.5; // Más agresivo si el contraste es bajo
    
    for (let i = 0; i < data.length; i += 4) {
      const value = data[i];
      let newValue;
      
      if (value < midpoint) {
        // Hacer el texto más oscuro
        newValue = Math.max(0, (value - midpoint) * factor + midpoint);
      } else {
        // Hacer el fondo más claro
        newValue = Math.min(255, (value - midpoint) * factor + midpoint);
      }
      
      data[i] = newValue;
      data[i + 1] = newValue;
      data[i + 2] = newValue;
    }
  };

  // Binarización optimizada para texto negro sobre blanco
  const applyOptimizedBinarization = (data: Uint8ClampedArray, width: number, height: number) => {
    // Método de Otsu adaptado para texto
    const histogram = new Array(256).fill(0);
    const totalPixels = width * height;
    
    // Construir histograma
    for (let i = 0; i < data.length; i += 4) {
      histogram[data[i]]++;
    }
    
    let sum = 0;
    for (let i = 0; i < 256; i++) {
      sum += i * histogram[i];
    }
    
    let sumB = 0;
    let wB = 0;
    let wF = 0;
    let varMax = 0;
    let threshold = 0;
    
    for (let t = 0; t < 256; t++) {
      wB += histogram[t];
      if (wB === 0) continue;
      
      wF = totalPixels - wB;
      if (wF === 0) break;
      
      sumB += t * histogram[t];
      
      const mB = sumB / wB;
      const mF = (sum - sumB) / wF;
      
      const varBetween = wB * wF * (mB - mF) * (mB - mF);
      
      if (varBetween > varMax) {
        varMax = varBetween;
        threshold = t;
      }
    }
    
    // Aplicar umbral con un sesgo hacia el texto negro
    const adjustedThreshold = Math.max(threshold - 15, 0); // Favorecer texto negro
    
    for (let i = 0; i < data.length; i += 4) {
      const value = data[i] < adjustedThreshold ? 0 : 255;
      data[i] = value;
      data[i + 1] = value;
      data[i + 2] = value;
    }
  };

  // Limpiar ruido final conservando los bordes del texto
  const cleanNoise = (data: Uint8ClampedArray, width: number, height: number) => {
    const tempData = new Uint8ClampedArray(data.length);
    for (let i = 0; i < data.length; i++) {
      tempData[i] = data[i];
    }
    
    // Filtro de limpieza conservador que preserva los bordes
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const pixelIndex = (y * width + x) * 4;
        const currentPixel = tempData[pixelIndex];
        
        // Contar vecinos del mismo color
        let sameColorCount = 0;
        const neighbors = [];
        
        for (let ky = -1; ky <= 1; ky++) {
          for (let kx = -1; kx <= 1; kx++) {
            if (ky === 0 && kx === 0) continue;
            const neighborPos = ((y + ky) * width + (x + kx)) * 4;
            const neighborValue = tempData[neighborPos];
            neighbors.push(neighborValue);
            if (Math.abs(neighborValue - currentPixel) < 50) {
              sameColorCount++;
            }
          }
        }
        
        // Si el pixel es muy diferente de sus vecinos, suavizar
        if (sameColorCount < 3) {
          const avgNeighbor = neighbors.reduce((a, b) => a + b, 0) / neighbors.length;
          const blendedValue = (currentPixel + avgNeighbor) / 2;
          data[pixelIndex] = blendedValue;
          data[pixelIndex + 1] = blendedValue;
          data[pixelIndex + 2] = blendedValue;
        }
      }
    }
  };

  // Pipeline optimizado específicamente para texto negro sobre fondo blanco
  const enhanceImageForOCR = (ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) => {
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;

    // 1. Conversión a escala de grises optimizada para texto
    // Usar pesos específicos que realzan el contraste entre texto negro y fondo blanco
    for (let i = 0; i < data.length; i += 4) {
      // Pesos optimizados para detectar texto negro: mayor peso al canal verde
      const gray = Math.round(0.21 * data[i] + 0.72 * data[i + 1] + 0.07 * data[i + 2]);
      data[i] = gray;
      data[i + 1] = gray;
      data[i + 2] = gray;
    }

    // 2. Aplicar nitidez específica para texto
    applySharpenFilter(data, canvas.width, canvas.height);
    
    // 3. Mejorar contraste específicamente para texto negro/fondo blanco
    enhanceTextContrast(data, canvas.width, canvas.height);
    
    // 4. Aplicar binarización optimizada para texto negro sobre blanco
    applyOptimizedBinarization(data, canvas.width, canvas.height);
    
    // 5. Limpiar ruido final
    cleanNoise(data, canvas.width, canvas.height);
    
    ctx.putImageData(imageData, 0, 0);
  };

  const takePhoto = async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    
    if (!video || !canvas) return;
    
    setIsCapturing(true);
    
    try {
      const scaleFactor = 2.0;
      
      if (showFrame) {
        // Capturar solo el área del marco
        const videoContainer = video.parentElement;
        if (!videoContainer) return;
        
        const containerRect = videoContainer.getBoundingClientRect();
        const videoRect = video.getBoundingClientRect();
        
        // Calcular las dimensiones reales del video mostrado
        const videoAspectRatio = video.videoWidth / video.videoHeight;
        const containerAspectRatio = containerRect.width / containerRect.height;
        
        let displayedVideoWidth, displayedVideoHeight;
        let offsetX = 0, offsetY = 0;
        
        if (videoAspectRatio > containerAspectRatio) {
          // El video se ajusta por ancho
          displayedVideoWidth = containerRect.width;
          displayedVideoHeight = containerRect.width / videoAspectRatio;
          offsetY = (containerRect.height - displayedVideoHeight) / 2;
        } else {
          // El video se ajusta por alto
          displayedVideoHeight = containerRect.height;
          displayedVideoWidth = containerRect.height * videoAspectRatio;
          offsetX = (containerRect.width - displayedVideoWidth) / 2;
        }
        
        // Calcular la posición del marco relativa al video mostrado
        const frameLeft = (containerRect.width / 2) - (frameSize.width / 2) + framePosition.x;
        const frameTop = (containerRect.height / 2) - (frameSize.height / 2) + framePosition.y;
        
        // Convertir coordenadas del marco a coordenadas del video real
        const scaleX = video.videoWidth / displayedVideoWidth;
        const scaleY = video.videoHeight / displayedVideoHeight;
        
        // Ajustar por el offset y aplicar zoom
        const sourceX = Math.max(0, ((frameLeft - offsetX) * scaleX) / zoom + (panX * scaleX) / zoom);
        const sourceY = Math.max(0, ((frameTop - offsetY) * scaleY) / zoom + (panY * scaleY) / zoom);
        const sourceWidth = Math.min(
          video.videoWidth - sourceX, 
          (frameSize.width * scaleX) / zoom
        );
        const sourceHeight = Math.min(
          video.videoHeight - sourceY, 
          (frameSize.height * scaleY) / zoom
        );
        
        // Asegurarse de que las dimensiones sean válidas
        if (sourceWidth <= 0 || sourceHeight <= 0) {
          console.warn('Dimensiones del marco inválidas');
          return;
        }
        
        // Configurar canvas para el tamaño del marco
        canvas.width = sourceWidth * scaleFactor;
        canvas.height = sourceHeight * scaleFactor;
        
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        
        // Dibujar solo el área del marco
        ctx.drawImage(
          video,
          sourceX, sourceY, sourceWidth, sourceHeight,
          0, 0, canvas.width, canvas.height
        );
        
        console.log('Marco capturado:', {
          frameSize,
          framePosition,
          sourceX: sourceX.toFixed(1),
          sourceY: sourceY.toFixed(1),
          sourceWidth: sourceWidth.toFixed(1),
          sourceHeight: sourceHeight.toFixed(1),
          canvasSize: `${canvas.width}x${canvas.height}`
        });
        
      } else {
        // Capturar toda la imagen aplicando zoom y paneo
        const finalWidth = video.videoWidth * scaleFactor;
        const finalHeight = video.videoHeight * scaleFactor;
        
        canvas.width = finalWidth;
        canvas.height = finalHeight;
        
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        
        // Aplicar zoom y centrado
        ctx.save();
        ctx.translate(finalWidth / 2, finalHeight / 2);
        ctx.scale(zoom, zoom);
        ctx.translate(-panX / zoom, -panY / zoom);
        ctx.translate(-video.videoWidth * scaleFactor / 2, -video.videoHeight * scaleFactor / 2);
        
        ctx.drawImage(video, 0, 0, finalWidth, finalHeight);
        ctx.restore();
      }
      
      // Aplicar procesamiento optimizado para OCR
      const ctx = canvas.getContext('2d');
      if (ctx) {
        enhanceImageForOCR(ctx, canvas);
      }
      
      // Convertir a imagen con máxima calidad
      const imageData = canvas.toDataURL('image/png', 1.0);
      onCapture(imageData);
      
    } catch (error) {
      console.error('Error al capturar la imagen:', error);
    } finally {
      setIsCapturing(false);
    }
  };

  return (
    <div className="camera-capture">
      <div 
        className="video-container"
        onMouseDown={handleMouseDown}
        onMouseMove={(e) => {
          handleMouseMove(e);
          handleFrameMouseMove(e);
        }}
        onMouseUp={() => {
          handleMouseUp();
          handleFrameMouseUp();
        }}
        onMouseLeave={() => {
          handleMouseUp();
          handleFrameMouseUp();
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        style={{ cursor: isDragging ? 'grabbing' : 'grab' }}
      >
        <div className="video-wrapper">
          <video 
            ref={videoRef} 
            autoPlay 
            playsInline
            className="camera-video"
            style={{
              transform: `scale(${zoom}) translate(${panX / zoom}px, ${panY / zoom}px)`,
              transformOrigin: 'center center'
            }}
          />
        </div>
        
        {/* Marco de Enfoque */}
        {showFrame && (
          <div 
            className="focus-frame"
            style={{
              width: frameSize.width + 'px',
              height: frameSize.height + 'px',
              left: `calc(50% + ${framePosition.x}px - ${frameSize.width / 2}px)`,
              top: `calc(50% + ${framePosition.y}px - ${frameSize.height / 2}px)`,
              cursor: isDraggingFrame ? 'grabbing' : 'grab'
            }}
            onMouseDown={handleFrameMouseDown}
          >
            <div className="frame-corners">
              <div className="corner corner-tl"></div>
              <div className="corner corner-tr"></div>
              <div className="corner corner-bl"></div>
              <div className="corner corner-br"></div>
            </div>
            <div className="frame-center-dot"></div>
            <div className="frame-drag-hint">Arrastra para mover</div>
          </div>
        )}
        
        <canvas ref={canvasRef} style={{ display: 'none' }} />
        
        {/* Frame Controls Overlay */}
        <div className="frame-controls">
          <button 
            onClick={toggleFrame}
            className={`frame-btn ${showFrame ? 'active' : ''}`}
          >
            {showFrame ? '🔲' : '🔳'}
          </button>
          
          {showFrame && (
            <>
              <button 
                onClick={() => adjustFrameSize('small')}
                className="frame-btn size-btn"
              >
                S
              </button>
              <button 
                onClick={() => adjustFrameSize('medium')}
                className="frame-btn size-btn"
              >
                M
              </button>
              <button 
                onClick={() => adjustFrameSize('large')}
                className="frame-btn size-btn"
              >
                L
              </button>
              <button 
                onClick={centerFrame}
                className="frame-btn"
              >
                🎯
              </button>
            </>
          )}
        </div>
        
        {/* Zoom Controls Overlay */}
        <div className="zoom-controls">
          <button 
            onClick={handleZoomOut}
            className="zoom-btn zoom-out"
            disabled={zoom <= 0.5}
          >
            ➖
          </button>
          <span className="zoom-display">{(zoom * 100).toFixed(0)}%</span>
          <button 
            onClick={handleZoomIn}
            className="zoom-btn zoom-in"
            disabled={zoom >= 3}
          >
            ➕
          </button>
          <button 
            onClick={resetZoomAndPan}
            className="zoom-btn reset-btn"
          >
            🎯
          </button>
        </div>
        
        {isCapturing && (
          <div className="capture-overlay">
            <div className="loading-spinner"></div>
            <p>Procesando imagen...</p>
          </div>
        )}
      </div>
      
      <div className="camera-controls">
        <button 
          onClick={startCamera}
          className="btn-primary"
        >
          📹 Iniciar Cámara
        </button>
        
        <button 
          onClick={takePhoto}
          disabled={isCapturing}
          className="btn-capture"
        >
          {isCapturing ? 'Capturando...' : '📷 Capturar Texto'}
        </button>
      </div>
      
      <div className="tips">
        <h4>💡 Consejos para mejores resultados:</h4>
        <ul>
          <li>• 🎯 <strong>Optimizado para texto negro sobre fondo blanco</strong></li>
          <li>• Use 🔲/🔳 para activar/desactivar el marco de enfoque</li>
          <li>• <strong>Arrastre el marco verde directamente</strong> para posicionarlo</li>
          <li>• Ajuste el tamaño del marco: S (pequeño), M (mediano), L (grande)</li>
          <li>• Use ➕/➖ para hacer zoom y enfocar el texto</li>
          <li>• Solo se captura el área dentro del marco</li>
          <li>• Funciona mejor con documentos, libros, pantallas, etc.</li>
          <li>• Mantener buena iluminación uniforme sin sombras</li>
        </ul>
      </div>
    </div>
  );
};

export default CameraCapture;
