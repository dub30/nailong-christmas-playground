// MediaPipe Tasks Vision 0.10.21 and Google's float16 gesture recognizer v1.
// Both the model and the inference runtime are served by this site.
(() => {
  "use strict";

  const inWorker = typeof document === "undefined";
  const scriptURL = inWorker ? self.location.href : document.currentScript.src;
  const assets = new URL("assets/gesture/", scriptURL);

  async function createRecognizer() {
    const { GestureRecognizer } = await import(new URL("vision_bundle.mjs", assets));
    const fileset = {
      wasmLoaderPath: new URL("wasm/vision_wasm_internal.js", assets).href,
      wasmBinaryPath: new URL("wasm/vision_wasm_internal.wasm", assets).href,
    };
    return GestureRecognizer.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: new URL("gesture_recognizer.task", assets).href },
      runningMode: "VIDEO",
      numHands: 1,
    });
  }

  function classify(model, frame, time) {
    const result = model.recognizeForVideo(frame, time);
    const top = result.gestures[0]?.[0];
    let pose = "";
    if (top?.score >= 0.55) {
      if (top.categoryName === "Open_Palm") pose = "palm";
      if (top.categoryName === "Closed_Fist") pose = "fist";
    }
    return { tracked: result.landmarks.length > 0, pose, time };
  }

  if (inWorker) {
    let model;
    self.onmessage = async ({ data }) => {
      try {
        if (data.type === "init") {
          model = await createRecognizer();
          self.postMessage({ type: "ready" });
        } else {
          const result = classify(model, data.frame, data.time);
          self.postMessage({ type: "frame", result });
        }
      } catch (error) {
        self.postMessage({ type: "error", message: String(error) });
      } finally {
        data.frame?.close();
      }
    };
    return;
  }

  let active = null;

  function setStatus(session, status, error) {
    if (active !== session || session.status === status) return;
    session.status = status;
    session.callbacks.onStatus?.(status, error);
  }

  function stop() {
    const session = active;
    if (!session) return;
    active = null;
    cancelAnimationFrame(session.animation);
    session.cancelWorkerInit?.();
    session.worker?.terminate();
    session.model?.close();
    session.stream?.getTracks().forEach(track => track.stop());
    if (session.video) {
      session.video.pause();
      session.video.srcObject = null;
    }
  }

  function fail(session, error) {
    if (session !== active) return;
    const denied = ["NotAllowedError", "SecurityError"].includes(error?.name);
    const unsupported = error?.name === "NotSupportedError";
    setStatus(session, denied ? "denied" : unsupported ? "unsupported" : "error", error);
    if (active === session) stop();
  }

  function receivedFrame(session, { tracked, pose, time }) {
    if (session !== active) return;
    session.busy = false;
    if (tracked) {
      session.lastSeen = time;
      setStatus(session, "tracking");
    } else if (session.lastSeen > 0 && time - session.lastSeen > 650) {
      session.accepted = "";
      setStatus(session, "lost");
    }

    if (session.candidate !== pose) {
      session.candidate = pose;
      session.since = time;
      return;
    }
    // A stable open hand arms exactly one punch. Holding a fist never repeats it.
    if (!pose || pose === session.accepted || time - session.since < 150) return;
    if (pose === "palm") {
      session.accepted = pose;
      session.callbacks.onPalm?.();
    } else if (session.accepted === "palm") {
      session.accepted = pose;
      session.callbacks.onFist?.();
    }
  }

  async function prepareEngine(session) {
    if (window.Worker && window.OffscreenCanvas && window.createImageBitmap) {
      try {
        await new Promise((resolve, reject) => {
          const worker = new Worker(scriptURL);
          session.worker = worker;
          session.cancelWorkerInit = () => reject(new Error("Camera closed"));
          worker.onerror = event => reject(new Error(event.message));
          worker.onmessage = ({ data }) => {
            if (data.type === "ready") resolve();
            if (data.type === "error") reject(new Error(data.message));
          };
          worker.postMessage({ type: "init" });
        });
        if (active !== session) return;
        session.cancelWorkerInit = null;
        session.worker.onerror = event => fail(session, new Error(event.message));
        session.worker.onmessage = ({ data }) => {
          if (data.type === "error") fail(session, new Error(data.message));
          if (data.type === "frame") receivedFrame(session, data.result);
        };
        return;
      } catch {
        session.cancelWorkerInit = null;
        session.worker?.terminate();
        session.worker = null;
        if (session !== active) return;
      }
    }
    const model = await createRecognizer();
    if (session !== active) model.close();
    else session.model = model;
  }

  function processFrames(session, time) {
    if (active !== session) return;
    session.animation = requestAnimationFrame(nextTime => processFrames(session, nextTime));
    const video = session.video;
    if (document.hidden || session.busy || video.readyState < 2 ||
        video.currentTime === session.lastVideoTime || time - session.lastFrame < 75) return;
    session.busy = true;
    session.lastFrame = time;
    session.lastVideoTime = video.currentTime;
    if (session.worker) {
      createImageBitmap(video).then(frame => {
        if (active !== session) return frame.close();
        session.worker.postMessage({ type: "frame", frame, time }, [frame]);
      }).catch(error => fail(session, error));
    } else {
      try {
        receivedFrame(session, classify(session.model, video, time));
      } catch (error) {
        fail(session, error);
      }
    }
  }

  async function start(callbacks = {}) {
    stop();
    const session = {
      callbacks, accepted: "", candidate: "", since: 0, lastSeen: 0,
      lastFrame: -Infinity, lastVideoTime: -1, animation: 0, busy: false,
    };
    active = session;
    try {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia ||
          !window.WebAssembly || location.protocol === "file:") {
        throw new DOMException("Camera gestures require HTTPS or localhost and WebAssembly.", "NotSupportedError");
      }
      setStatus(session, "loading");
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
      });
      if (session !== active) {
        stream.getTracks().forEach(track => track.stop());
        return false;
      }
      session.stream = stream;
      const video = document.createElement("video");
      session.video = video;
      video.muted = true;
      video.playsInline = true;
      video.srcObject = stream;
      stream.getVideoTracks()[0].addEventListener("ended", () => {
        fail(session, new Error("Camera disconnected."));
      }, { once: true });
      await video.play();
      if (session !== active) return false;
      await prepareEngine(session);
      if (session !== active) return false;
      setStatus(session, "ready");
      processFrames(session, performance.now());
      return true;
    } catch (error) {
      fail(session, error);
      return false;
    }
  }

  window.NailoGesture = Object.freeze({ start, stop });
  window.addEventListener("pagehide", stop);
})();
