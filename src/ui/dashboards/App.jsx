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
    <SkinProvider>
      <div className="app-shell">
        {phase === 'DISPATCH' && <DispatchMapUI gameStateData={gameStateData} />}
        {phase === 'SCENE_SIZEUP' && <SceneSizeupUI gameStateData={gameStateData} />}
        {phase === 'COMMAND_CENTER' && <CommandCenterUI />}
        {phase === 'AFTER_ACTION_REPORT' && <AfterActionReportUI gameStateData={gameStateData} />}
        {phase === 'PROGRESS_REVIEW' && <ProgressReviewUI gameStateData={gameStateData} />}
      </div>
    </SkinProvider>
  );
}
