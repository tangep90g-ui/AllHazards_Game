import React, { useState, useEffect } from 'react';
import { gameState } from '../../core/StateManager';
import { globalEvents } from '../../core/EventSystem';
import { soundEngine } from '../../core/SoundEngine';
import { SkinProvider } from '../theme/SkinContext';
import AfterActionReportUI from './AfterActionReportUI';
import DispatchMapUI from './DispatchMapUI';
import SceneSizeupUI from './SceneSizeupUI';
import CommandCenterUI from './CommandCenterUI';
import ProgressReviewUI from './ProgressReviewUI';

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMsg: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, errorMsg: error?.message || String(error) };
  }

  componentDidCatch(error, info) {
    console.error('[AllHazards ErrorBoundary]', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem',
            backgroundColor: '#0c1220',
            color: '#f8fafc',
            textAlign: 'center',
            gap: '0.75rem'
          }}
        >
          <div style={{ fontSize: '1.25rem', fontWeight: 900, color: '#f87171' }}>
            ⚠️ 畫面渲染發生異常（已安全攔截）
          </div>
          <div
            style={{
              fontSize: '0.78rem',
              color: '#cbd5e1',
              maxWidth: '420px',
              backgroundColor: 'rgba(15,23,42,0.85)',
              padding: '0.65rem 0.85rem',
              borderRadius: '10px',
              border: '1px solid rgba(248,113,113,0.4)',
              wordBreak: 'break-word'
            }}
          >
            {this.state.errorMsg}
          </div>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, errorMsg: '' });
              gameState.resetGame({ difficulty: 'combat', seedMode: 'random', playerRole: 'TRIAGE' });
            }}
            className="ah-btn"
            style={{
              minHeight: '44px',
              padding: '0 1.2rem',
              backgroundColor: '#38bdf8',
              color: '#082f49',
              fontSize: '0.88rem'
            }}
          >
            🔄 立即返回派遣大廳
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [gameStateData, setGameStateData] = useState(gameState.getState());

  // Parse Classroom Instructor Shared Link (?seed=...&scen=...&role=...&diff=...) on boot!
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const urlSeed = params.get('seed');
      const urlScen = params.get('scen');
      const urlRole = params.get('role');
      const urlDiff = params.get('diff');
      if (urlSeed || urlScen || urlRole || urlDiff) {
        gameState.resetGame({
          difficulty: urlDiff || 'combat',
          seedMode: urlSeed ? 'custom' : 'random',
          customSeed: urlSeed || undefined,
          forcedScenarioId: urlScen || undefined,
          playerRole: urlRole || 'TRIAGE'
        });
      }
    } catch {
      // ignore invalid URL params
    }
  }, []);

  useEffect(() => {
    const onStateUpdate = (newState) => {
      setGameStateData(newState);
    };
    globalEvents.on('STATE_UPDATE', onStateUpdate);
    return () => globalEvents.off('STATE_UPDATE', onStateUpdate);
  }, []);

  const { phase } = gameStateData;

  useEffect(() => {
    if (phase === 'DISPATCH' || phase === 'SCENE_SIZEUP' || phase === 'PROGRESS_REVIEW') {
      soundEngine.setMusicState('LOBBY', 0);
    }
  }, [phase]);

  return (
    <AppErrorBoundary>
      <SkinProvider>
        <div className="app-shell">
          {phase === 'DISPATCH' && <DispatchMapUI gameStateData={gameStateData} />}
          {phase === 'SCENE_SIZEUP' && <SceneSizeupUI gameStateData={gameStateData} />}
          {phase === 'COMMAND_CENTER' && <CommandCenterUI />}
          {phase === 'AFTER_ACTION_REPORT' && <AfterActionReportUI gameStateData={gameStateData} />}
          {phase === 'PROGRESS_REVIEW' && <ProgressReviewUI gameStateData={gameStateData} />}
        </div>
      </SkinProvider>
    </AppErrorBoundary>
  );
}
