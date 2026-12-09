import React from 'react';
import { SehatKuApp } from './SehatKuApp';

/**
 * Compatibility wrapper so any existing import of HealthDashboard
 * seamlessly mounts the standalone SehatKu v2.0 App.
 */
export const HealthDashboard = ({ onBack }) => {
  return <SehatKuApp onExitToMkl={onBack} />;
};

export default HealthDashboard;
