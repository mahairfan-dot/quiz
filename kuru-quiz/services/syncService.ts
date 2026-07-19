
import { getServerClock } from '../src/lib/api.ts';

let offset = 0;
let calibrated = false;
let isCalibrating = false;

export const calibrateClock = async (uid: string) => {
  if (isCalibrating) return;
  isCalibrating = true;

  const samples: { offset: number; latency: number }[] = [];

  // Take 5 samples to find the one with the lowest latency
  // We remove the safety timeout fallback to local time as requested
  for (let i = 0; i < 5; i++) {
    try {
      const startTime = Date.now();
      
      const { serverTime } = await getServerClock();

      if (serverTime) {
        const endTime = Date.now();
        const latency = (endTime - startTime) / 2;
        const currentOffset = serverTime - (endTime - latency);
        samples.push({ offset: currentOffset, latency });
      }

      await new Promise(r => setTimeout(r, 200));
    } catch (err) {
      console.error("Calibration sample error:", err);
    }
  }

  if (samples.length > 0) {
    // Pick the sample with the lowest latency (most accurate)
    const bestSample = samples.sort((a, b) => a.latency - b.latency)[0];
    offset = bestSample.offset;
    calibrated = true;
    console.log(`Clock calibrated. Best Latency: ${bestSample.latency.toFixed(1)}ms, Offset: ${offset.toFixed(1)}ms`);
  } else {
    // If all samples failed, we keep retrying instead of falling back to local
    console.warn("Clock calibration failed. Retrying in 2 seconds...");
    setTimeout(() => calibrateClock(uid), 2000);
  }
  
  isCalibrating = false;
  return offset;
};

export const isClockCalibrated = () => calibrated;

export const getServerTime = () => Date.now() + offset;
