import React, { useState, useEffect } from 'react';
import { Play, RotateCcw, Volume2, VolumeX, Link, Copy, Plus, Trash2, Key, CheckCircle, AlertTriangle, Users, Send, Share2 } from 'lucide-react';
import { generateBingoCard } from '../utils/bingoGenerator';

export default function AdminDashboard({ socket, gameState }) {
  const [meetLink, setMeetLink] = useState('');
  const [keyInput, setKeyInput] = useState('');
  const [cardsCount, setCardsCount] = useState(1);
  const [keysList, setKeysList] = useState({});
  const [activeTarget, setActiveTarget] = useState('line1');
  const [winConfig, setWinConfig] = useState({
    line1: true,
    line2: true,
    line3: true,
    full: true
  });
  
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [claims, setClaims] = useState([]);
  const [verificationCard, setVerificationCard] = useState(null);

  // Initialize values from state if synced
  useEffect(() => {
    if (gameState) {
      setMeetLink(gameState.meetLink || '');
      setWinConfig(gameState.winConfig || { line1: true, line2: true, line3: true, full: true });
      setActiveTarget(gameState.activeTarget || 'line1');
      setKeysList(gameState.keys || {});
    }
  }, [gameState]);

  useEffect(() => {
    if (!socket) return;
    
    // Listen for claims from players
    socket.on('admin:claimReceived', (claim) => {
      setClaims(prev => [claim, ...prev]);
      if (soundEnabled) {
        playNotificationSound();
      }
    });

    return () => {
      socket.off('admin:claimReceived');
    };
  }, [socket, soundEnabled]);

  const playNotificationSound = () => {
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5
      osc.frequency.setValueAtTime(880.00, audioCtx.currentTime + 0.15); // A5
      gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.4);
    } catch (e) {
      console.log('Audio error:', e);
    }
  };

  const handleSaveConfig = () => {
    if (socket) {
      socket.emit('admin:config', {
        meetLink,
        winConfig,
        activeTarget
      });
    }
  };

  const handleGenerateKey = () => {
    const key = keyInput.trim() ? keyInput.trim().toUpperCase() : Math.floor(100000 + Math.random() * 900000).toString();
    const updatedKeys = { ...keysList, [key]: parseInt(cardsCount) };
    setKeysList(updatedKeys);
    setKeyInput('');
    if (socket) {
      socket.emit('admin:keys', updatedKeys);
    }
  };

  const handleAutoGenerateKey = () => {
    let key;
    do {
      key = Math.floor(100000 + Math.random() * 900000).toString();
    } while (keysList[key] !== undefined);
    setKeyInput(key);
  };

  const handleShareKeyWhatsApp = (key) => {
    const gameLink = window.location.origin;
    const text = encodeURIComponent(`¡Hola! Únete a la partida de Bingo en Línea 🚀\n\n1. Entra al juego aquí: ${gameLink}\n2. Selecciona rol "Jugador"\n3. Tu llave de acceso es: *${key}* 🔑\n\n¡Mucha suerte! 🎯`);
    const whatsappUrl = `https://api.whatsapp.com/send?text=${text}`;
    window.open(whatsappUrl, '_blank');
  };

  const handleShareGameWhatsApp = () => {
    const gameLink = window.location.origin;
    const text = encodeURIComponent(`¡Hola a todos! 📢\n\nJugaremos Bingo en Línea hoy. Conéctense aquí:\n🔗 ${gameLink}\n\nLos códigos de acceso se los enviaré en privado. ¡Los espero! 🏆`);
    const whatsappUrl = `https://api.whatsapp.com/send?text=${text}`;
    window.open(whatsappUrl, '_blank');
  };

  const handleDeleteKey = (keyToDelete) => {
    const updatedKeys = { ...keysList };
    delete updatedKeys[keyToDelete];
    setKeysList(updatedKeys);
    if (socket) {
      socket.emit('admin:keys', updatedKeys);
    }
  };

  const handleStartGame = () => {
    if (socket) {
      socket.emit('admin:start');
      handleSaveConfig();
    }
  };

  const handleResetGame = () => {
    if (window.confirm('¿Seguro que deseas reiniciar el juego? Se borrarán los números cantados.')) {
      setClaims([]);
      setVerificationCard(null);
      if (socket) {
        socket.emit('admin:reset');
      }
    }
  };

  const speakNumber = (letter, number) => {
    if (!soundEnabled) return;
    try {
      const speech = new SpeechSynthesisUtterance(`${letter}. ${number}`);
      speech.lang = 'es-ES';
      speech.rate = 0.9;
      window.speechSynthesis.speak(speech);
    } catch (e) {
      console.log('Speech error:', e);
    }
  };

  const handleDrawNumber = () => {
    if (!gameState || !gameState.gameActive) {
      alert('Debes iniciar la partida primero.');
      return;
    }

    const called = gameState.calledNumbers || [];
    if (called.length >= 75) {
      alert('Ya se han cantado todos los números.');
      return;
    }

    let nextNum;
    do {
      nextNum = Math.floor(Math.random() * 75) + 1;
    } while (called.includes(nextNum));

    let letter = '';
    if (nextNum <= 15) letter = 'B';
    else if (nextNum <= 30) letter = 'I';
    else if (nextNum <= 45) letter = 'N';
    else if (nextNum <= 60) letter = 'G';
    else letter = 'O';

    if (socket) {
      socket.emit('admin:callNumber', nextNum);
    }
    
    speakNumber(letter, nextNum);
  };

  const getLetterForNumber = (num) => {
    if (num <= 15) return 'B';
    if (num <= 30) return 'I';
    if (num <= 45) return 'N';
    if (num <= 60) return 'G';
    return 'O';
  };

  const verifyPlayerCard = (key, cardIdx) => {
    const cardColumns = generateBingoCard(key, cardIdx);
    setVerificationCard({ key, cardIdx, cardColumns });
  };

  const lastNumber = gameState?.calledNumbers?.[gameState.calledNumbers.length - 1];

  return (
    <div style={{ padding: '2rem', maxWidth: '1200px', margin: '0 auto', width: '100%' }}>
      {/* Header */}
      <div className="flex justify-between items-center mb-6 flex-wrap gap-4">
        <div>
          <h1 style={{ fontSize: '2.5rem', fontWeight: 800, margin: 0, background: 'linear-gradient(135deg, #a78bfa 0%, #ec4899 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            Panel de Administrador
          </h1>
          <p style={{ color: 'var(--text-secondary)' }}>Configura la partida, extrae bolas y verifica ganadores en tiempo real.</p>
        </div>
        <div className="flex gap-2">
          <button className="btn-secondary" style={{ borderColor: 'rgba(37, 211, 102, 0.4)', color: '#25D366' }} onClick={handleShareGameWhatsApp}>
            <Share2 size={20} /> Compartir Juego
          </button>
          <button className="btn-secondary" onClick={() => setSoundEnabled(!soundEnabled)}>
            {soundEnabled ? <Volume2 size={20} /> : <VolumeX size={20} />}
            {soundEnabled ? 'Sonido Activado' : 'Silenciado'}
          </button>
          <button className="btn-secondary" onClick={handleResetGame}>
            <RotateCcw size={20} /> Reiniciar Juego
          </button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem' }}>
        
        {/* CONFIGURATION & MEET LINK */}
        <div className="glass-panel p-6 flex flex-col gap-4">
          <h2 className="text-xl font-bold mb-2 flex items-center gap-2 text-cyan-400">
            <Link size={20} /> Configuración de Partida
          </h2>
          
          <div className="flex flex-col gap-2">
            <label className="text-sm font-bold text-gray-300">Enlace de Google Meet</label>
            <div className="flex gap-2">
              <input 
                type="text" 
                placeholder="Pegar enlace de Meet" 
                value={meetLink} 
                onChange={(e) => setMeetLink(e.target.value)}
                style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-glass)', borderRadius: '8px', padding: '0.5rem 1rem', color: 'white', flex: 1 }}
              />
              <button 
                className="btn-secondary" 
                onClick={() => window.open('https://meet.google.com/new', '_blank')}
                title="Abrir Google Meet para crear reunión"
              >
                Crear Meet
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-sm font-bold text-gray-300">Jugadas Disponibles</label>
            <div className="grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.5rem' }}>
              {Object.keys(winConfig).map((patt) => (
                <label key={patt} className="flex items-center gap-2 p-2 rounded cursor-pointer hover:bg-white/5" style={{ border: '1px solid rgba(255,255,255,0.05)' }}>
                  <input 
                    type="checkbox" 
                    checked={winConfig[patt]} 
                    onChange={(e) => {
                      const updated = { ...winConfig, [patt]: e.target.checked };
                      setWinConfig(updated);
                    }}
                  />
                  <span className="text-sm capitalize">{patt.replace('line', 'Línea ').replace('full', 'Cartón Lleno')}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-sm font-bold text-gray-300">Jugada Objetivo Actual</label>
            <select 
              value={activeTarget} 
              onChange={(e) => {
                setActiveTarget(e.target.value);
                if (socket) socket.emit('admin:changeTarget', e.target.value);
              }}
              style={{ background: '#12101a', border: '1px solid var(--border-glass)', borderRadius: '8px', padding: '0.5rem', color: 'white' }}
            >
              <option value="line1">1ª Línea</option>
              <option value="line2">2ª Línea</option>
              <option value="line3">3ª Línea</option>
              <option value="full">Cartón Lleno (BINGO)</option>
            </select>
          </div>

          <button className="btn-primary w-full mt-2" onClick={handleSaveConfig}>
            Guardar Configuración
          </button>
        </div>

        {/* KEYS GENERATOR */}
        <div className="glass-panel p-6 flex flex-col gap-4">
          <h2 className="text-xl font-bold mb-2 flex items-center gap-2 text-purple-400">
            <Key size={20} /> Llaves de Acceso
          </h2>

          <div className="flex flex-col gap-2">
            <label className="text-sm font-bold text-gray-300">Generar Nueva Llave (6 dígitos)</label>
            <div className="flex gap-2 flex-wrap sm:flex-nowrap">
              <input 
                type="text" 
                placeholder="Código de 6 dígitos" 
                value={keyInput} 
                onChange={(e) => setKeyInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-glass)', borderRadius: '8px', padding: '0.5rem 1rem', color: 'white', flex: 1, minWidth: '120px' }}
              />
              <button className="btn-secondary" onClick={handleAutoGenerateKey} style={{ padding: '0.5rem' }}>
                Auto
              </button>
              <div className="flex items-center gap-1">
                <span className="text-xs text-gray-400">Cartones:</span>
                <input 
                  type="number" 
                  min="1" 
                  max="6" 
                  value={cardsCount} 
                  onChange={(e) => setCardsCount(e.target.value)}
                  style={{ width: '50px', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-glass)', borderRadius: '8px', padding: '0.5rem', color: 'white', textAlign: 'center' }}
                />
              </div>
              <button className="btn-primary" onClick={handleGenerateKey}>
                <Plus size={18} /> Agregar
              </button>
            </div>
          </div>

          <div style={{ maxHeight: '180px', overflowY: 'auto', border: '1px solid var(--border-glass)', borderRadius: '8px', padding: '0.5rem' }}>
            {Object.keys(keysList).length === 0 ? (
              <p className="text-center text-sm p-4 text-gray-500">No hay llaves generadas aún.</p>
            ) : (
              <table className="w-full text-sm text-left">
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-glass)', color: 'var(--text-secondary)' }}>
                    <th className="py-2">Código</th>
                    <th className="py-2 text-center">Cartones</th>
                    <th className="py-2 text-right">Compartir / Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(keysList).map(([k, count]) => (
                    <tr key={k} style={{ borderBottom: '1px solid rgba(255,255,255,0.02)' }}>
                      <td className="py-2 font-bold text-white flex items-center gap-2">
                        {k}
                        <button 
                          onClick={() => {
                            navigator.clipboard.writeText(k);
                            alert('Código copiado al portapapeles!');
                          }}
                          className="hover:text-primary text-gray-500" 
                          style={{ background: 'none', border: 'none', cursor: 'pointer' }}
                        >
                          <Copy size={12} />
                        </button>
                      </td>
                      <td className="py-2 text-center">{count}</td>
                      <td className="py-2 text-right">
                        <div className="flex gap-2 justify-end">
                          <button 
                            onClick={() => handleShareKeyWhatsApp(k)} 
                            className="text-green-400 hover:text-green-300"
                            style={{ background: 'none', border: 'none', cursor: 'pointer' }}
                            title="Compartir por WhatsApp"
                          >
                            <Send size={16} />
                          </button>
                          <button onClick={() => handleDeleteKey(k)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#ef4444' }}>
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* TÓMBOLA CONTROL */}
        <div className="glass-panel p-6 flex flex-col items-center justify-center gap-4 text-center">
          <h2 className="text-xl font-bold mb-2 text-pink-400 w-full flex justify-between items-center">
            <span>Tómbola Virtual</span>
            {gameState?.gameActive && (
              <span className="text-xs px-2 py-1 rounded bg-green-500/20 text-green-400 border border-green-500/30">Juego Activo</span>
            )}
          </h2>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '2rem', margin: '1rem 0' }}>
            {lastNumber ? (
              <div className="tombola-ball">
                <div>
                  <div style={{ fontSize: '1rem', fontWeight: 500, opacity: 0.8, lineHeight: 1 }}>{getLetterForNumber(lastNumber)}</div>
                  {lastNumber}
                </div>
              </div>
            ) : (
              <div className="tombola-ball" style={{ background: 'radial-gradient(circle at 30% 30%, #4b5563 0%, #1f2937 100%)', boxShadow: 'none' }}>
                <span style={{ fontSize: '1.5rem', opacity: 0.5 }}>Tómbola</span>
              </div>
            )}

            {/* Small box for last number (as user specified: 'el ultimo numero cantado visible en un cuadro pequeño') */}
            {gameState?.calledNumbers?.length > 1 && (
              <div className="flex flex-col items-center gap-1">
                <span className="text-xs text-gray-400">Anterior</span>
                <div className="last-number-box" style={{ background: 'radial-gradient(circle at 30% 30%, #a78bfa 0%, #5b21b6 100%)', width: '50px', height: '50px', fontSize: '1.2rem' }}>
                  {gameState.calledNumbers[gameState.calledNumbers.length - 2]}
                </div>
              </div>
            )}
          </div>

          <div className="flex gap-2 w-full">
            {!gameState?.gameActive ? (
              <button className="btn-primary w-full" onClick={handleStartGame}>
                <Play size={20} /> Iniciar Partida
              </button>
            ) : (
              <button className="btn-primary w-full" style={{ background: 'linear-gradient(135deg, #ec4899 0%, #db2777 100%)' }} onClick={handleDrawNumber}>
                ¡Sacar Bola! ({gameState.calledNumbers.length}/75)
              </button>
            )}
          </div>
        </div>

      </div>

      {/* DETAILED HISTORY BOARD OF CALLED NUMBERS */}
      <div className="glass-panel p-6 mt-6">
        <h2 className="text-xl font-bold mb-4 text-cyan-400">Panel de Control General</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '1rem' }}>
          {['B', 'I', 'N', 'G', 'O'].map((letter, colIdx) => {
            const min = colIdx * 15 + 1;
            const max = min + 14;
            const cells = [];
            for (let i = min; i <= max; i++) {
              cells.push(i);
            }
            return (
              <div key={letter} style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.03)', padding: '0.5rem', borderRadius: '8px' }}>
                <div className="font-bold text-center text-lg mb-2 text-white" style={{ borderBottom: '1px solid var(--border-glass)', paddingBottom: '0.25rem' }}>{letter}</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '4px' }}>
                  {cells.map(num => {
                    const isCalled = gameState?.calledNumbers?.includes(num);
                    return (
                      <div 
                        key={num} 
                        style={{ 
                          aspectRatio: 1, 
                          display: 'flex', 
                          alignItems: 'center', 
                          justifyContent: 'center', 
                          borderRadius: '6px', 
                          fontSize: '0.85rem',
                          fontWeight: 'bold',
                          background: isCalled ? 'var(--primary)' : 'rgba(255,255,255,0.03)',
                          color: isCalled ? 'white' : 'var(--text-muted)',
                          boxShadow: isCalled ? '0 0 8px var(--primary-glow)' : 'none',
                          border: isCalled ? '1px solid #c084fc' : '1px solid transparent'
                        }}
                      >
                        {num}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* CLAIMS PANEL & VERIFICATION */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem', marginTop: '1.5rem' }}>
        
        {/* CLAIMS RECEIVED */}
        <div className="glass-panel p-6">
          <h2 className="text-xl font-bold mb-4 text-yellow-400 flex items-center gap-2">
            <Users size={20} /> Reclamaciones de Ganadores
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '300px', overflowY: 'auto' }}>
            {claims.length === 0 ? (
              <p className="text-center text-sm p-4 text-gray-500">Ningún jugador ha cantado Bingo/Línea todavía.</p>
            ) : (
              claims.map((claim, idx) => (
                <div key={idx} className="flex justify-between items-center p-3 rounded" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-glass)' }}>
                  <div>
                    <div className="font-bold text-white">{claim.key}</div>
                    <div className="text-xs text-purple-300">
                      Reclama: <span className="uppercase font-bold">{claim.pattern.replace('line', 'Línea ').replace('full', 'Bingo')}</span> (Cartón {claim.cardIndex + 1})
                    </div>
                    <div className="text-xs text-gray-500">{claim.timestamp}</div>
                  </div>
                  <button className="btn-secondary" style={{ padding: '0.25rem 0.75rem', fontSize: '0.85rem' }} onClick={() => verifyPlayerCard(claim.key, claim.cardIndex)}>
                    Verificar
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* VERIFICATION CARTON LAYOUT */}
        <div className="glass-panel p-6">
          <h2 className="text-xl font-bold mb-4 text-green-400 flex items-center gap-2">
            <CheckCircle size={20} /> Verificador de Cartón
          </h2>
          
          {verificationCard ? (
            <div>
              <p className="text-sm text-gray-300 mb-2">
                Cartón de <span className="font-bold text-white">{verificationCard.key}</span> (Índice {verificationCard.cardIdx + 1})
              </p>
              
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '4px', maxWidth: '300px', margin: '0 auto' }}>
                {['B', 'I', 'N', 'G', 'O'].map(letter => (
                  <div key={letter} className="text-center font-bold text-sm text-gray-400">{letter}</div>
                ))}
                
                {/* 5x5 grid drawing (columns form) */}
                {Array.from({ length: 5 }).map((_, rowIndex) => (
                  <React.Fragment key={rowIndex}>
                    {Array.from({ length: 5 }).map((_, colIndex) => {
                      const value = verificationCard.cardColumns[colIndex][rowIndex];
                      const isFree = value === 'LIBRE';
                      const isCalled = isFree || gameState?.calledNumbers?.includes(value);
                      
                      return (
                        <div 
                          key={`${colIndex}-${rowIndex}`} 
                          style={{
                            aspectRatio: 1,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '0.8rem',
                            fontWeight: 'bold',
                            borderRadius: '6px',
                            background: isCalled ? 'radial-gradient(circle at 30% 30%, #86efac 0%, #22c55e 100%)' : 'rgba(255,255,255,0.03)',
                            color: isCalled ? 'black' : 'var(--text-secondary)',
                            border: isCalled ? '1px solid #4ade80' : '1px solid transparent',
                            textDecoration: isFree ? 'underline' : 'none'
                          }}
                          title={isCalled ? 'Número llamado y válido' : 'No llamado'}
                        >
                          {isFree ? '★' : value}
                        </div>
                      );
                    })}
                  </React.Fragment>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-center text-sm p-8 text-gray-500">Selecciona "Verificar" en una reclamación para analizar el cartón del jugador.</p>
          )}
        </div>

      </div>

    </div>
  );
}
