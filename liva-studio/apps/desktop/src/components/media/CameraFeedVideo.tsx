import { useEffect, useRef } from "react";
import { mediaDeviceService } from "../../services/mediaDeviceService";
import { useStudioStore } from "../../store/useStudioStore";

interface CameraFeedVideoProps {
  deviceId?: string;
  mirror?: boolean;
  className?: string;
}

export function CameraFeedVideo({
  deviceId,
  mirror = false,
  className = "w-full h-full object-cover",
}: CameraFeedVideoProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const videoStreamVersion = useStudioStore((s) => s.videoStreamVersion);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;

    const stream = deviceId ? mediaDeviceService.getVideoStream(deviceId) : null;
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
    if (stream) {
      el.play().catch(() => {});
    }
  }, [deviceId, videoStreamVersion]);

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted
      className={`${className} ${mirror ? "-scale-x-100" : ""}`}
    />
  );
}
