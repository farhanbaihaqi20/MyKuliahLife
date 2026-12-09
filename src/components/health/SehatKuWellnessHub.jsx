import React from 'react';
import { Droplets, Moon, Smile, CheckSquare, Wind, Scale } from 'lucide-react';
import WaterIntakeView from './WaterIntakeView';
import SleepTrackerView from './SleepTrackerView';
import MoodCheckinView from './MoodCheckinView';
import HabitTrackerView from './HabitTrackerView';
import BreathingResetView from './BreathingResetView';
import BmiCalculatorView from './BmiCalculatorView';

const WELLNESS_MODULES = [
  { id: 'water', label: 'Hidrasi', icon: Droplets },
  { id: 'sleep', label: 'Pola Tidur', icon: Moon },
  { id: 'mood', label: 'Mood & Jurnal', icon: Smile },
  { id: 'habits', label: 'Kebiasaan', icon: CheckSquare },
  { id: 'breathe', label: 'Jeda Napas', icon: Wind },
  { id: 'bmi', label: 'Tubuh & BMI', icon: Scale }
];

export const SehatKuWellnessHub = ({
  activeModule = 'water',
  onSelectModule,
  onShowToast
}) => {
  return (
    <div className="animate-fade-in">
      {/* Clean Top Pill Switcher — Zero Nested Back-Button Friction */}
      <div className="sk-hub-pills" role="tablist" aria-label="Modul Wellness SehatKu">
        {WELLNESS_MODULES.map((mod) => {
          const Icon = mod.icon;
          const isActive = activeModule === mod.id;
          return (
            <button
              key={mod.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`sk-hub-pill ${isActive ? 'active' : ''}`}
              onClick={() => onSelectModule(mod.id)}
            >
              <Icon size={15} />
              <span>{mod.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Wellness Module Canvas */}
      {activeModule === 'water' && <WaterIntakeView onShowToast={onShowToast} />}
      {activeModule === 'sleep' && <SleepTrackerView onShowToast={onShowToast} />}
      {activeModule === 'mood' && <MoodCheckinView onShowToast={onShowToast} />}
      {activeModule === 'habits' && <HabitTrackerView onShowToast={onShowToast} />}
      {activeModule === 'breathe' && <BreathingResetView onShowToast={onShowToast} />}
      {activeModule === 'bmi' && <BmiCalculatorView onShowToast={onShowToast} />}
    </div>
  );
};

export default SehatKuWellnessHub;
