import {
  Layers, PenLine, Headphones, BarChart3, Database, Box, HardDrive, Mail, Globe, Sheet, Megaphone, MessageCircle, BookOpen, Sparkles,
  Code2, Image, FileText, Settings, Play, type LucideIcon,
} from 'lucide-react';

const MAP: Record<string, LucideIcon> = {
  layers: Layers, pen: PenLine, headphones: Headphones, chart: BarChart3, db: Database, box: Box, drive: HardDrive, mail: Mail,
  wp: Globe, sheet: Sheet, meta: Megaphone, slack: MessageCircle, notion: BookOpen, ai: Sparkles, code: Code2, image: Image,
  file: FileText, gear: Settings, play: Play,
};
export const iconFor = (k: string): LucideIcon => MAP[k] ?? Box;
