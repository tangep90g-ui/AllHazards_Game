import React, { useState, useEffect } from 'react';
import { gameState } from '../../core/StateManager';
import { globalEvents } from '../../core/EventSystem';
import { SkinProvider } from '../theme/SkinContext';
import AfterActionReportUI from './AfterActionReportUI';
import DispatchMapUI from './DispatchMapUI';
import SceneSizeupUI from './SceneSizeupUI';
import CommandCenterUI from './CommandCenterUI';
import ProgressReviewUI from './ProgressReviewUI';

export default function App() {
  const [gameStateData, setGameStateData] = useState(gameState.getState());

  useEffect(() => {
    const onStateUpdate = (newState) => {
      setGameStateData(newState);
    };
    globalEvents.on('STATE_UPDATE', onStateUpdate);
    return () => globalEvents.off('STATE_UPDATE', onStateUpdate);
  }, []);

  const { phase } = gameStateData;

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
