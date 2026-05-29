import React, { useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import { User, Shield, Wifi, WifiOff } from 'lucide-react';
import AdminDashboard from './components/AdminDashboard';
import PlayerDashboard from './components/PlayerDashboard';

// Dynamically determine WebSocket Server URL
const getSocketUrl = () => {
  // Read environment variable if deployed on Vercel pointing to Render
  const envUrl = import.meta.env.VITE_WS_URL;
  if (envUrl) {
    return envUrl;
  }

  const host = window.location.hostname;
  const port = window.location.port;
  // If we are playing on the dev server (usually port 5173), target the backend at port 3001.
  if (port === '5173') {
    return `http://${host}:3001`;
  }
  return window.location.origin;
};

function App() {
  const [role, setRole] = useState(null); // 'admin', 'player', or null
  const [adminPassword, setAdminPassword] = useState('');
  const [adminAuthorized, setAdminAuthorized] = useState(false);
  const [passError, setPassError] = useState('');
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [gameState, setGameState] = useState({
    calledNumbers: [],
    meetLink: '',
    winConfig: { line1: true, line2: true, line3: true, full: true },
    activeTarget: 'line1',
    keys: {},
    gameActive: false
  });

  useEffect(() => {
    let newSocket;
    try {
      const socketUrl = getSocketUrl();
      console.log('Connecting to Socket.io at:', socketUrl);
      newSocket = io(socketUrl, {
        reconnectionAttempts: 5,
        timeout: 10000
      });

      setSocket(newSocket);

      newSocket.on('connect', () => {
        setConnected(true);
        console.log('Connected to Bingo Socket Server');
      });

      newSocket.on('disconnect', () => {
        setConnected(false);
        console.log('Disconnected from Bingo Socket Server');
      });

      newSocket.on('stateUpdated', (updatedState) => {
        setGameState(updatedState);
      });
    } catch (err) {
      console.error('Socket connection error:', err);
    }

    // Check URL query parameters or localStorage for role restoration
    const savedRole = localStorage.getItem('bingo_role');
    if (savedRole) {
      setRole(savedRole);
      if (savedRole === 'admin') {
        const savedAuth = localStorage.getItem('bingo_admin_auth');
        if (savedAuth === 'true') {
          setAdminAuthorized(true);
        }
      }
    }

    return () => {
      if (newSocket) newSocket.close();
    };
  }, []);

  const handleSelectRole = (selectedRole) => {
    setRole(selectedRole);
    localStorage.setItem('bingo_role', selectedRole);
    if (selectedRole !== 'admin') {
      setAdminAuthorized(false);
      localStorage.removeItem('bingo_admin_auth');
    }
  };

  const handleExitToRoleSelection = () => {
    if (window.confirm('¿Quieres volver al menú principal?')) {
      setRole(null);
      setAdminAuthorized(false);
      setAdminPassword('');
      setPassError('');
      localStorage.removeItem('bingo_role');
      localStorage.removeItem('bingo_admin_auth');
    }
  };

  const handleAdminLogin = (e) => {
    e.preventDefault();
    // Default admin password is 'admin123'
    if (adminPassword === 'admin123') {
      setAdminAuthorized(true);
      setPassError('');
      localStorage.setItem('bingo_admin_auth', 'true');
    } else {
      setPassError('Contraseña de administrador incorrecta');
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'radial-gradient(circle at 50% 0%, #1e1b4b 0%, #0a090e 70%)' }}>
      
      {/* Top Navbar */}
      <header className="glass-panel" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem 2rem', margin: '1rem', borderRadius: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer' }} onClick={handleExitToRoleSelection}>
          <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%)', display: 'flex', alignItems: 'center', justify: 'center', color: 'white', fontWeight: 'bold', fontSize: '1.2rem', boxShadow: '0 0 10px rgba(139, 92, 246, 0.5)' }}>
            B
          </div>
          <span style={{ fontWeight: 800, fontSize: '1.25rem', letterSpacing: '-0.5px', background: 'linear-gradient(135deg, #fff 0%, #a78bfa 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            Bingo Digital
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          {/* Connection Status Indicator */}
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold" style={{ background: connected ? 'rgba(34, 197, 94, 0.1)' : 'rgba(239, 68, 68, 0.1)', border: `1px solid ${connected ? 'rgba(34, 197, 94, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`, color: connected ? '#4ade80' : '#f87171' }}>
            {connected ? (
              <>
                <Wifi size={12} /> Conectado
              </>
            ) : (
              <>
                <WifiOff size={12} /> Desconectado
              </>
            )}
          </div>
          {role && (
            <button 
              className="btn-secondary" 
              style={{ padding: '0.25rem 0.75rem', fontSize: '0.8rem' }}
              onClick={handleExitToRoleSelection}
            >
              Menú Principal
            </button>
          )}
        </div>
      </header>

      {/* Main Content Area */}
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        {!role ? (
          <div style={{ display: 'flex', flex: 1, alignItems: 'center', justifyContent: 'center', padding: '2rem' }}>
            <div className="glass-panel p-8 text-center flex flex-col gap-6" style={{ maxWidth: '480px', width: '100%' }}>
              <div>
                <h1 style={{ fontSize: '2.5rem', fontWeight: 800, margin: '0 0 0.5rem', color: 'white' }}>Bingo en Línea</h1>
                <p style={{ color: 'var(--text-secondary)' }}>Selecciona tu rol para comenzar la partida de Bingo.</p>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <button 
                  onClick={() => handleSelectRole('admin')}
                  className="glass-panel flex flex-col items-center justify-center p-6 gap-3 hover:scale-105 cursor-pointer text-white hover:border-purple-500" 
                  style={{ background: 'rgba(139, 92, 246, 0.05)' }}
                >
                  <Shield size={36} className="text-purple-400" />
                  <span className="font-bold">Administrador</span>
                  <span className="text-xs text-gray-400">Controla la tómbola y las llaves de acceso</span>
                </button>

                <button 
                  onClick={() => handleSelectRole('player')}
                  className="glass-panel flex flex-col items-center justify-center p-6 gap-3 hover:scale-105 cursor-pointer text-white hover:border-pink-500"
                  style={{ background: 'rgba(236, 72, 153, 0.05)' }}
                >
                  <User size={36} className="text-pink-400" />
                  <span className="font-bold">Jugador</span>
                  <span className="text-xs text-gray-400">Introduce tu llave y marca tus cartones</span>
                </button>
              </div>
            </div>
          </div>
        ) : role === 'admin' ? (
          !adminAuthorized ? (
            <div style={{ display: 'flex', flex: 1, alignItems: 'center', justifyContent: 'center', padding: '2rem' }}>
              <form onSubmit={handleAdminLogin} className="glass-panel p-8 flex flex-col gap-6" style={{ maxWidth: '400px', width: '100%', borderTop: '4px solid var(--primary)' }}>
                <div className="text-center">
                  <h2 style={{ fontSize: '1.8rem', fontWeight: 800, margin: '0 0 0.5rem', color: '#fff' }}>Acceso de Administrador</h2>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Ingresa la contraseña de seguridad para entrar al panel de administración.</p>
                </div>
                <div className="flex flex-col gap-2">
                  <input 
                    type="password" 
                    placeholder="Contraseña" 
                    value={adminPassword} 
                    onChange={(e) => setAdminPassword(e.target.value)}
                    style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-glass)', borderRadius: '10px', padding: '0.75rem 1rem', color: 'white', fontSize: '1.1rem', textAlign: 'center' }}
                  />
                </div>
                {passError && (
                  <p className="text-center text-sm font-semibold" style={{ color: '#ef4444' }}>{passError}</p>
                )}
                <button type="submit" className="btn-primary w-full" style={{ padding: '0.75rem' }}>
                  Verificar Clave
                </button>
              </form>
            </div>
          ) : (
            <AdminDashboard socket={socket} gameState={gameState} />
          )
        ) : (
          <PlayerDashboard socket={socket} gameState={gameState} />
        )}
      </main>

      {/* Footer */}
      <footer style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
        Bingo Digital &copy; 2026. Diseñado con interfaz moderna y elegante.
      </footer>
    </div>
  );
}

export default App;
