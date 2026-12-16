import React from 'react';
import {
  Award,
  BookMarked,
  BookOpen,
  Calculator,
  CalendarCheck,
  Compass,
  Flame,
  FlaskConical,
  Globe2,
  Languages,
  Layers,
  PenTool,
  Rocket,
  Sparkles,
  Zap,
} from 'lucide-react';
import { SubjectMeta } from '../types/study';

export const SubjectIcon: React.FC<{
  iconName: SubjectMeta['iconName'];
  className?: string;
  color?: string;
}> = ({ iconName, className = 'w-5 h-5', color }) => {
  const style = color ? { color } : undefined;
  switch (iconName) {
    case 'BookOpen':
      return <BookOpen className={className} style={style} />;
    case 'Calculator':
      return <Calculator className={className} style={style} />;
    case 'FlaskConical':
      return <FlaskConical className={className} style={style} />;
    case 'Globe2':
      return <Globe2 className={className} style={style} />;
    case 'Languages':
      return <Languages className={className} style={style} />;
  }
};

export const BadgeIcon: React.FC<{
  name: string;
  className?: string;
  style?: React.CSSProperties;
}> = ({ name, className = 'w-6 h-6', style }) => {
  switch (name) {
    case 'Rocket':
      return <Rocket className={className} style={style} />;
    case 'Flame':
      return <Flame className={className} style={style} />;
    case 'Zap':
      return <Zap className={className} style={style} />;
    case 'Crown':
      return <Award className={className} style={style} />;
    case 'Sparkles':
      return <Sparkles className={className} style={style} />;
    case 'Compass':
      return <Compass className={className} style={style} />;
    case 'Layers':
      return <Layers className={className} style={style} />;
    case 'CalendarCheck':
      return <CalendarCheck className={className} style={style} />;
    case 'Award':
      return <Award className={className} style={style} />;
    case 'PenTool':
      return <PenTool className={className} style={style} />;
    case 'Calculator':
      return <Calculator className={className} style={style} />;
    case 'BookMarked':
      return <BookMarked className={className} style={style} />;
    default:
      return <Sparkles className={className} style={style} />;
  }
};
