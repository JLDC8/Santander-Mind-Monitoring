import React, { useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';

// TypeScript declaration for Chart.js from CDN
declare const Chart: any;

const MAX_DATA_POINTS = 30;
const WEBSOCKET_URL = 'ws://localhost:8765';
const RECONNECT_DELAY = 5000; // 5 seconds

const App = () => {
  const [metric, setMetric] = useState<number | string>('--');
  const [status, setStatus] = useState<string>('Conectando...');
  const [history, setHistory] = useState<number[]>([]);
  const [labels, setLabels] = useState<string[]>([]);
  
  const chartRef = useRef<HTMLCanvasElement>(null);
  const chartInstanceRef = useRef<any>(null);
  const reconnectTimeoutRef = useRef<number | null>(null);

  const updateData = (value: number) => {
    setMetric(value.toFixed(2));
    const now = new Date();
    const timeLabel = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}`;

    setHistory(prevHistory => {
        const newHistory = [...prevHistory, value];
        return newHistory.length > MAX_DATA_POINTS ? newHistory.slice(1) : newHistory;
    });

    setLabels(prevLabels => {
        const newLabels = [...prevLabels, timeLabel];
        return newLabels.length > MAX_DATA_POINTS ? newLabels.slice(1) : newLabels;
    });
  };

  useEffect(() => {
    let ws: WebSocket;

    const connect = () => {
      ws = new WebSocket(WEBSOCKET_URL);

      ws.onopen = () => {
        console.log('Conectado al script local.');
        setStatus('Conectado');
        if (reconnectTimeoutRef.current) {
          clearTimeout(reconnectTimeoutRef.current);
          reconnectTimeoutRef.current = null;
        }
      };

      ws.onmessage = (event) => {
        try {
          const data = event.data;
          const parsedValue = parseFloat(data);
          if (!isNaN(parsedValue) && isFinite(parsedValue)) {
              updateData(parsedValue);
          } else {
              console.warn("Dato recibido no es un número:", data);
          }
        } catch (error) {
          console.error("Error al procesar el mensaje:", error);
        }
      };

      ws.onerror = (event) => {
        console.error('Error en la conexión WebSocket. Esto suele ocurrir si el script de Python no está en ejecución.');
        console.debug('Detalles del evento de error:', event);
      };

      ws.onclose = () => {
        console.log(`Conexión cerrada. Intentando reconectar en ${RECONNECT_DELAY / 1000} segundos...`);
        setStatus('Reconectando...');
        
        if (reconnectTimeoutRef.current) {
          clearTimeout(reconnectTimeoutRef.current);
        }
        
        reconnectTimeoutRef.current = window.setTimeout(connect, RECONNECT_DELAY);
      };
    };

    connect();

    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (ws) {
        ws.onclose = null;
        ws.close();
      }
    };
  }, []);

  // Effect to create and destroy the chart instance
  useEffect(() => {
    if (!chartRef.current) return;
    const ctx = chartRef.current.getContext('2d');
    if (!ctx) return;

    chartInstanceRef.current = new Chart(ctx, {
        type: 'line',
        data: {
            labels: [],
            datasets: [{
                label: 'Histórico de Métrica',
                data: [],
                fill: true,
                backgroundColor: 'rgba(236, 0, 0, 0.1)',
                borderColor: '#EC0000',
                pointBackgroundColor: '#EC0000',
                pointBorderColor: '#fff',
                pointHoverBackgroundColor: '#fff',
                pointHoverBorderColor: '#EC0000',
                tension: 0.4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: { beginAtZero: true, max: 105 },
                x: { display: true }
            },
            plugins: { legend: { display: false } },
            animation: { duration: 250 }
        }
    });

    return () => {
      if (chartInstanceRef.current) {
        chartInstanceRef.current.destroy();
        chartInstanceRef.current = null;
      }
    };
  }, []);

  // Effect to update the chart with new data
  useEffect(() => {
    if (chartInstanceRef.current) {
      chartInstanceRef.current.data.labels = labels;
      chartInstanceRef.current.data.datasets[0].data = history;
      chartInstanceRef.current.update('quiet');
    }
  }, [history, labels]);


  const getStatusColor = () => {
    switch (status) {
      case 'Conectado': return 'status-connected';
      case 'Error':
      case 'Desconectado': return 'status-disconnected';
      case 'Reconectando...':
      default: return 'status-connecting';
    }
  };

  return (
    <div className="dashboard-container">
      <header className="dashboard-header">
        <svg
          className="santander-logo"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M21.36,9.58a6.3,6.3,0,0,0-5.18-4,6.58,6.58,0,0,0-4.7,2.2,6.58,6.58,0,0,0-4.7-2.2,6.3,6.3,0,0,0-5.18,4A6,6,0,0,0,2,14.73a6.16,6.16,0,0,0,4.42,4.86,6.16,6.16,0,0,0,4.86-4.42,6,6,0,0,0,1.52-4.15A6,6,0,0,0,14.3,6.9a6.16,6.16,0,0,0,4.86,4.42,6,6,0,0,0,4.59-5.17A6,6,0,0,0,21.36,9.58Z"
            fill="#EC0000"
          />
        </svg>
        <h1>Santander Mind Monitoring</h1>
      </header>
      <main className="dashboard-content">
        <div className="metric-card">
          <p className="metric-label">MÉTRICA ACTUAL</p>
          <h2 className="metric-value">{metric}</h2>
          <div className={`status-indicator ${getStatusColor()}`}>
            <span className="status-dot"></span>
            <span className="status-text">{status}</span>
          </div>
        </div>
        <div className="chart-container">
            <canvas ref={chartRef}></canvas>
        </div>
      </main>
      <footer className="dashboard-footer">
          <p>Esperando datos de <strong>ws://localhost:8765</strong></p>
      </footer>
    </div>
  );
};

const container = document.getElementById('root');
const root = createRoot(container!);
root.render(<App />);