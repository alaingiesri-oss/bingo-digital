import React, { useState, useEffect, useRef } from 'react';
import { LogIn, Video, Trophy, Wifi, WifiOff, Volume2, VolumeX } from 'lucide-react';
import { generateBingoCard } from '../utils/bingoGenerator';
import confetti from 'canvas-confetti';

export default function PlayerDashboard({ socket, gameState }) {
  const [accessCode, setAccessCode] = useState('');
  const [joined, setJoined] = useState(false);
  const [cardCount, setCardCount] = useState(0);
  const [activeCardTab, setActiveCardTab] = useState(0);
  const [markedCells, setMarkedCells] = useState({}); // format: { 'cardIndex-colIndex-rowIndex': true }
  
  const [errorMsg, setErrorMsg] = useState('');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [claimStatus, setClaimStatus] = useState('');

  // Audio effects when drawing or marking
  const playClickSound = () => {
    if (!soundEnabled) return;
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, audioCtx.currentTime); // A4
      gain.gain.setValueAtTime(0.05, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.1);
    } catch (e) {
      console.log('Audio error:', e);
    }
  };

  const playSuccessSound = () => {
    if (!soundEnabled) return;
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, audioCtx.currentTime); // C5
      osc.frequency.setValueAtTime(659.25, audioCtx.currentTime + 0.1); // E5
      osc.frequency.setValueAtTime(783.99, audioCtx.currentTime + 0.2); // G5
      osc.frequency.setValueAtTime(1046.50, audioCtx.currentTime + 0.3); // C6
      gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.6);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.6);
    } catch (e) {
      console.log('Audio error:', e);
    }
  };

  // Re-connect to game session if socket changes or room requires it
  const handleJoin = (e) => {
    if (e) e.preventDefault();
    if (!accessCode.trim()) return;

    setErrorMsg('');
    const code = accessCode.trim().toUpperCase();

    if (socket) {
      socket.emit('player:join', code, (res) => {
        if (res.success) {
          setCardCount(res.cardCount);
          setJoined(true);
          // Set localStorage to remember session
          localStorage.setItem('bingo_access_code', code);
        } else {
          setErrorMsg(res.error || 'Código inválido');
        }
      });
    } else {
      setErrorMsg('No hay conexión con el servidor.');
    }
  };

  // Check if we already have an active session in localStorage
  useEffect(() => {
    const savedCode = localStorage.getItem('bingo_access_code');
    if (savedCode && socket) {
      socket.emit('player:join', savedCode, (res) => {
        if (res.success) {
          setAccessCode(savedCode);
          setCardCount(res.cardCount);
          setJoined(true);
        }
      });
    }
  }, [socket]);

  // Clean claimStatus message after a timeout
  useEffect(() => {
    if (claimStatus) {
      const timer = setTimeout(() => setClaimStatus(''), 4000);
      return () => clearTimeout(timer);
    }
  }, [claimStatus]);

  // Trigger sound when server sends a new number
  useEffect(() => {
    if (!socket || !joined) return;

    socket.on('numberCalled', () => {
      if (soundEnabled) {
        // Soft synth pop sound for new called ball
        try {
          const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(330, audioCtx.currentTime); // E4
          osc.frequency.setValueAtTime(660, audioCtx.currentTime + 0.1); // E5
          gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.005, audioCtx.currentTime + 0.3);
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.start();
          osc.stop(audioCtx.currentTime + 0.3);
        } catch (e) {}
      }
    });

    socket.on('gameReset', () => {
      // Clear marks when admin resets
      setMarkedCells({});
      setClaimStatus('La partida ha sido reiniciada.');
    });

    return () => {
      socket.off('numberCalled');
      socket.off('gameReset');
    };
  }, [socket, joined, soundEnabled]);

  const toggleCell = (cardIdx, colIdx, rowIdx) => {
    // Center is always FREE and marked
    if (colIdx === 2 && rowIdx === 2) return;
    
    playClickSound();
    const cellKey = `${cardIdx}-${colIdx}-${rowIdx}`;
    setMarkedCells(prev => ({
      ...prev,
      [cellKey]: !prev[cellKey]
    }));
  };

  const handleClaim = (pattern) => {
    if (!socket) return;
    
    socket.emit('player:claimWin', {
      key: accessCode.toUpperCase(),
      pattern,
      cardIndex: activeCardTab
    });

    // Trigger celebration effects
    confetti({
      particleCount: 150,
      spread: 80,
      origin: { y: 0.6 }
    });
    playSuccessSound();
    
    setClaimStatus(`¡Has cantado ${pattern === 'full' ? 'BINGO' : 'Línea'}! Enviado al administrador.`);
  };

  // Generate cards
  const cards = [];
  for (let i = 0; i < cardCount; i++) {
    cards.push(generateBingoCard(accessCode.toUpperCase(), i));
  }

  // Get last number and previous numbers called
  const calledNumbers = gameState?.calledNumbers || [];
  const lastNumber = calledNumbers[calledNumbers.length - 1];
  const previousNumbers = calledNumbers.slice(-6, -1).reverse(); // Last 5 before the current one

  // Target translation
  const getTargetLabel = (tgt) => {
    if (tgt === 'line1') return '1ª Línea';
    if (tgt === 'line2') return '2ª Línea';
    if (tgt === 'line3') return '3ª Línea';
    return 'Cartón Lleno (BINGO)';
  };

  // Login View
  if (!joined) {
    return (
      <div style={{ display: 'flex', flex: 1, alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}>
        <form onSubmit={handleJoin} className="glass-panel p-8 flex flex-col gap-6" style={{ maxWidth: '400px', width: '100%', borderTop: '4px solid var(--primary)' }}>
          <div className="text-center">
            <h1 style={{ fontSize: '2rem', fontWeight: 800, margin: '0 0 0.5rem', color: '#fff' }}>Bingo Digital</h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Ingresa con el código de acceso proporcionado por el administrador.</p>
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-sm font-bold text-gray-300">Código de Acceso</label>
            <input 
              type="text" 
              placeholder="Ej. BINGO-1234" 
              value={accessCode} 
              onChange={(e) => setAccessCode(e.target.value)}
              style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-glass)', borderRadius: '10px', padding: '0.75rem 1rem', color: 'white', fontSize: '1.1rem', textTransform: 'uppercase', textAlign: 'center' }}
            />
          </div>

          {errorMsg && (
            <p className="text-center text-sm font-semibold" style={{ color: '#ef4444' }}>{errorMsg}</p>
          )}

          <button type="submit" className="btn-primary w-full" style={{ padding: '0.75rem' }}>
            <LogIn size={20} /> Entrar a Jugar
          </button>
        </form>
      </div>
    );
  }

  // Active Game View
  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, padding: '1rem', maxWidth: '1200px', margin: '0 auto', width: '100%', gap: '1rem' }}>
      
      {/* Header Info */}
      <div className="glass-panel p-4 flex justify-between items-center flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <div>
            <div className="text-xs text-gray-400">Jugador</div>
            <div className="font-bold text-white text-lg">{accessCode.toUpperCase()}</div>
          </div>
          <span className="text-xs px-2 py-1 rounded bg-purple-500/20 text-purple-400 border border-purple-500/30">
            {cardCount} {cardCount === 1 ? 'Cartón' : 'Cartones'}
          </span>
        </div>

        {gameState?.meetLink && (
          <a 
            href={gameState.meetLink.startsWith('http') ? gameState.meetLink : `https://${gameState.meetLink}`} 
            target="_blank" 
            rel="noopener noreferrer" 
            className="btn-secondary" 
            style={{ borderColor: 'rgba(34, 197, 94, 0.4)', color: '#4ade80' }}
          >
            <Video size={18} /> Google Meet de la Partida
          </a>
        )}

        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="text-xs text-gray-400">Jugando por:</div>
            <div className="font-bold text-pink-400 text-sm">{getTargetLabel(gameState?.activeTarget)}</div>
          </div>
          <button className="btn-secondary" style={{ padding: '0.5rem' }} onClick={() => setSoundEnabled(!soundEnabled)}>
            {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>
          <button 
            className="btn-secondary text-red-400 hover:text-red-300"
            style={{ padding: '0.5rem 0.75rem', fontSize: '0.8rem' }}
            onClick={() => {
              localStorage.removeItem('bingo_access_code');
              setJoined(false);
            }}
          >
            Salir
          </button>
        </div>
      </div>

      {/* Main SPLIT SCREEN Interface */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem', flex: 1 }}>
        
        {/* LEFT / UPPER PANEL: Current / Last Numbers & History */}
        <div className="glass-panel p-6 flex flex-col gap-6 items-center justify-center text-center">
          <div>
            <h2 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-2">Último Número Cantado</h2>
            {lastNumber ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
                {/* The visual small card style as requested */}
                <div className="last-number-box">
                  {lastNumber}
                </div>
                <p className="text-xs text-purple-300 font-semibold mt-1">
                  Columna {lastNumber <= 15 ? 'B' : lastNumber <= 30 ? 'I' : lastNumber <= 45 ? 'N' : lastNumber <= 60 ? 'G' : 'O'}
                </p>
              </div>
            ) : (
              <div className="last-number-box" style={{ background: '#1f2028', color: '#4b5563', boxShadow: 'none' }}>
                --
              </div>
            )}
          </div>

          <div className="w-full" style={{ borderTop: '1px solid var(--border-glass)', paddingTop: '1.5rem' }}>
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Últimos cantados</h3>
            {previousNumbers.length === 0 ? (
              <p className="text-xs text-gray-500">Esperando el sorteo...</p>
            ) : (
              <div className="flex justify-center gap-2 flex-wrap">
                {previousNumbers.map((num, idx) => {
                  let l = num <= 15 ? 'B' : num <= 30 ? 'I' : num <= 45 ? 'N' : num <= 60 ? 'G' : 'O';
                  return (
                    <div 
                      key={idx} 
                      className={`called-ball ${l}`} 
                      style={{ transform: `scale(${1 - idx * 0.08})`, opacity: 1 - idx * 0.15 }}
                    >
                      {num}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Quick claim buttons */}
          <div className="w-full mt-4 flex flex-col gap-2" style={{ borderTop: '1px solid var(--border-glass)', paddingTop: '1.5rem' }}>
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">¿Completaste el objetivo?</h3>
            <div className="flex gap-2">
              <button 
                className="btn-primary w-full" 
                onClick={() => handleClaim('line1')}
                style={{ background: 'linear-gradient(135deg, #a78bfa 0%, #7c3aed 100%)' }}
              >
                <Trophy size={16} /> ¡Línea!
              </button>
              <button 
                className="btn-primary w-full" 
                onClick={() => handleClaim('full')}
                style={{ background: 'linear-gradient(135deg, #ec4899 0%, #db2777 100%)' }}
              >
                <Trophy size={16} /> ¡BINGO!
              </button>
            </div>
            {claimStatus && (
              <p className="text-xs font-bold text-cyan-400 mt-2 animate-pulse">{claimStatus}</p>
            )}
          </div>
        </div>

        {/* RIGHT / LOWER PANEL: Bingo Cards */}
        <div className="glass-panel p-6 flex flex-col gap-4">
          
          {/* Card Selector (if cardCount > 1) */}
          {cardCount > 1 && (
            <div className="flex gap-1 overflow-x-auto pb-1" style={{ borderBottom: '1px solid var(--border-glass)' }}>
              {Array.from({ length: cardCount }).map((_, idx) => (
                <button
                  key={idx}
                  className={`py-2 px-4 rounded-t-lg font-bold text-sm transition-all ${activeCardTab === idx ? 'bg-purple-600/30 text-purple-300 border-b-2 border-purple-500' : 'text-gray-400 hover:text-white'}`}
                  onClick={() => setActiveCardTab(idx)}
                  style={{ background: activeCardTab === idx ? 'rgba(139, 92, 246, 0.15)' : 'transparent', border: 'none', cursor: 'pointer' }}
                >
                  Cartón {idx + 1}
                </button>
              ))}
            </div>
          )}

          {/* Render Bingo Card */}
          {cards[activeCardTab] ? (
            <div className="m-auto w-full" style={{ maxWidth: '400px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '6px' }}>
                
                {/* Headers B I N G O */}
                {['B', 'I', 'N', 'G', 'O'].map((lettr) => (
                  <div key={lettr} className="text-center font-bold text-lg text-white py-1">{lettr}</div>
                ))}
                
                {/* 5x5 grid cells */}
                {Array.from({ length: 5 }).map((_, rowIndex) => (
                  <React.Fragment key={rowIndex}>
                    {Array.from({ length: 5 }).map((_, colIndex) => {
                      const value = cards[activeCardTab][colIndex][rowIndex];
                      const isFree = value === 'LIBRE';
                      const cellKey = `${activeCardTab}-${colIndex}-${rowIndex}`;
                      const isMarked = isFree || !!markedCells[cellKey];

                      if (isFree) {
                        return (
                          <div 
                            key={cellKey} 
                            className="bingo-cell bingo-cell-free marked"
                          >
                            ★
                          </div>
                        );
                      }

                      return (
                        <div
                          key={cellKey}
                          onClick={() => toggleCell(activeCardTab, colIndex, rowIndex)}
                          className={`bingo-cell ${isMarked ? 'bingo-cell-marked' : 'bingo-cell-unmarked'}`}
                        >
                          {value}
                        </div>
                      );
                    })}
                  </React.Fragment>
                ))}

              </div>
              <p className="text-center text-xs text-gray-500 mt-4">Toca un número para marcarlo o desmarcarlo.</p>
            </div>
          ) : (
            <p className="text-center text-sm text-gray-500">Cargando cartón...</p>
          )}

        </div>

      </div>

    </div>
  );
}
