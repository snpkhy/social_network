import type { MediaEngine } from "@repo/client-core";

// Browser WebRTC adapter for the call controller in @repo/client-core.
// Globals are read only inside the methods, so importing this during SSR is safe.
export const webMediaEngine: MediaEngine<MediaStream> = {
  getUserMedia: (constraints) => navigator.mediaDevices.getUserMedia(constraints),

  createPeerConnection({ iceServers, onIceCandidate, onRemoteStream, onConnectionStateChange }) {
    const pc = new RTCPeerConnection({ iceServers });

    pc.onicecandidate = (event) => {
      if (event.candidate) onIceCandidate(event.candidate.toJSON());
    };
    pc.ontrack = (event) => {
      const [stream] = event.streams;
      if (stream) onRemoteStream(stream);
    };
    pc.onconnectionstatechange = () => onConnectionStateChange(pc.connectionState);

    return {
      addStream(stream) {
        for (const track of stream.getTracks()) {
          pc.addTrack(track, stream);
        }
      },
      createOffer: () => pc.createOffer(),
      createAnswer: () => pc.createAnswer(),
      setLocalDescription: (description) => pc.setLocalDescription(description),
      setRemoteDescription: (description) => pc.setRemoteDescription(description),
      hasRemoteDescription: () => pc.remoteDescription !== null,
      addIceCandidate: (candidate) => pc.addIceCandidate(candidate),
      close() {
        pc.ontrack = null;
        pc.onicecandidate = null;
        pc.onconnectionstatechange = null;
        try {
          pc.close();
        } catch {
          /* noop */
        }
      },
    };
  },
};
