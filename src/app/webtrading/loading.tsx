import { GoltreeLoader } from '@/components/ui/GoltreeLoader';

export default function TerminalLoading() {
  return (
    <div className="h-[100dvh] w-full flex items-center justify-center bg-[#FCFBFA] dark:bg-[#0A0A0C]">
      <GoltreeLoader size="lg" showCrest label="Launching Goltree Terminal…" />
    </div>
  );
}
