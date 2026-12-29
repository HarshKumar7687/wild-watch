import { Siren } from 'lucide-react';
import { useCameraFocus } from '../../context/CameraFocusContext.jsx';

export default function SendAidFAB() {
  const { openSendAid, activeCameraId } = useCameraFocus();

  return (
    <button
      type="button"
      onClick={() => openSendAid(activeCameraId)}
      className="fixed bottom-5 right-5 z-[900] flex items-center gap-2 rounded-full border border-red-400/50 bg-aid px-4 py-3 text-xs font-semibold text-white shadow-float transition hover:scale-[1.03] hover:bg-red-600 sm:hidden"
      aria-label="Send Aid Emergency Dispatch"
    >
      <Siren className="h-4 w-4 ops-pulse" />
      <span>Send Aid</span>
    </button>
  );
}
