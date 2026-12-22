import { GoltreeLoader } from '@/components/ui/GoltreeLoader';

export default function PortalLoading() {
  return (
    <div className="min-h-[60dvh] w-full flex items-center justify-center bg-transparent">
      <GoltreeLoader size="lg" showCrest label="Syncing Goltree Portal…" />
    </div>
  );
}
