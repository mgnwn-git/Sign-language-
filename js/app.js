
import {
  FilesetResolver,
  HandLandmarker
} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision/vision_bundle.mjs";

// =====================================
// 1. SELECT HTML ELEMENTS
// =====================================

const video = document.getElementById("webcam");
const canvas = document.getElementById("outputCanvas");
const ctx = canvas.getContext("2d");

const startButton = document.getElementById("startCamera");
const stopButton = document.getElementById("stopCamera");

const cameraStatus = document.getElementById("cameraStatus");
const placeholder = document.getElementById("cameraPlaceholder");

const recognitionResult =
  document.getElementById("recognitionResult");

const recognitionDetail =
  document.getElementById("recognitionDetail");

const phraseOutput =
  document.getElementById("phraseOutput");


// =====================================
// 2. APPLICATION VARIABLES
// =====================================

let handLandmarker = null;
let cameraStream = null;
let animationFrame = null;

let isRunning = false;
let lastVideoTime = -1;

let sentence = [];


// =====================================
// 3. INITIALIZE MEDIAPIPE
// =====================================

async function initializeModel() {

  recognitionResult.textContent = "Loading model...";
  recognitionDetail.textContent =
    "Preparing hand tracking system.";

  try {

    const vision = await FilesetResolver.forVisionTasks(
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision/wasm"
    );

    handLandmarker = await HandLandmarker.createFromOptions(
      vision,
      {
        baseOptions: {
          modelAssetPath:
            "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",

          delegate: "CPU"
        },

        runningMode: "VIDEO",

        numHands: 2,

        minHandDetectionConfidence: 0.5,

        minHandPresenceConfidence: 0.5,

        minTrackingConfidence: 0.5
      }
    );

    recognitionResult.textContent = "Model ready";

    recognitionDetail.textContent =
      "Start the camera to detect your hands.";

    return true;

  } catch (error) {

    console.error("Model error:", error);

    recognitionResult.textContent = "Model unavailable";

    recognitionDetail.textContent =
      "Check your internet connection and reload the app.";

    return false;
  }
}


// =====================================
// 4. START CAMERA
// =====================================

async function startCamera() {

  if (!navigator.mediaDevices?.getUserMedia) {

    alert(
      "Camera requires HTTPS or a supported secure preview."
    );

    return;
  }

  try {

    if (!handLandmarker) {

      const ready = await initializeModel();

      if (!ready) return;
    }

    cameraStream = await navigator.mediaDevices.getUserMedia({

      video: {
        facingMode: "user",

        width: {
          ideal: 1280
        },

        height: {
          ideal: 720
        }
      },

      audio: false

    });

    video.srcObject = cameraStream;

    await video.play();

    isRunning = true;

    lastVideoTime = -1;

    placeholder.style.display = "none";

    startButton.disabled = true;
    stopButton.disabled = false;

    cameraStatus.textContent = "Camera active";
    cameraStatus.classList.add("active");

    recognitionResult.textContent = "Looking for hands...";

    recognitionDetail.textContent =
      "Position your hands inside the camera frame.";

    detectHands();

  } catch (error) {

    console.error("Camera error:", error);

    alert(
      "Unable to access camera. Please check permissions."
    );
  }
}


// =====================================
// 5. STOP CAMERA
// =====================================

function stopCamera() {

  isRunning = false;

  if (animationFrame) {
    cancelAnimationFrame(animationFrame);
    animationFrame = null;
  }

  if (cameraStream) {

    cameraStream.getTracks().forEach(track => {
      track.stop();
    });

    cameraStream = null;
  }

  video.srcObject = null;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  startButton.disabled = false;
  stopButton.disabled = true;

  placeholder.style.display = "flex";

  cameraStatus.textContent = "Camera off";
  cameraStatus.classList.remove("active");

  recognitionResult.textContent = "Camera stopped";

  recognitionDetail.textContent =
    "Start the camera to continue.";
}


// =====================================
// 6. DETECT HANDS
// =====================================

function detectHands() {

  if (!isRunning) return;

  if (video.readyState >= 2 &&
      video.currentTime !== lastVideoTime) {

    lastVideoTime = video.currentTime;

    const results = handLandmarker.detectForVideo(
      video,
      performance.now()
    );

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (results.landmarks.length > 0) {

      recognitionResult.textContent =
        results.landmarks.length + " hand(s) detected";

      recognitionDetail.textContent =
        "Hand landmarks detected. IS gesture classification is not connected yet.";

      results.landmarks.forEach((landmarks, index) => {

        drawHand(landmarks);

      });

    } else {

      recognitionResult.textContent = "No hand detected";

      recognitionDetail.textContent =
        "Show your hand clearly to the camera.";

    }
  }

  animationFrame = requestAnimationFrame(detectHands);
}


// =====================================
// 7. DRAW HAND LANDMARKS
// =====================================

function drawHand(landmarks) {

  const connections = HandLandmarker.HAND_CONNECTIONS;

  // Draw connections between finger points

  ctx.lineWidth = 4;
  ctx.strokeStyle = "#A89BFF";

  connections.forEach(connection => {

    const start = landmarks[connection.start];
    const end = landmarks[connection.end];

    ctx.beginPath();

    ctx.moveTo(
      start.x * canvas.width,
      start.y * canvas.height
    );

    ctx.lineTo(
      end.x * canvas.width,
      end.y * canvas.height
    );

    ctx.stroke();

  });


  // Draw 21 hand landmarks

  landmarks.forEach(point => {

    ctx.beginPath();

    ctx.arc(
      point.x * canvas.width,
      point.y * canvas.height,
      6,
      0,
      Math.PI * 2
    );

    ctx.fillStyle = "#FFFFFF";

    ctx.fill();

    ctx.strokeStyle = "#6558D3";
    ctx.lineWidth = 2;

    ctx.stroke();

  });

}


// =====================================
// 8. SENTENCE BUILDER
// =====================================

function updateSentence() {

  if (sentence.length === 0) {

    phraseOutput.textContent =
      "Your sentence will appear here.";

  } else {

    phraseOutput.textContent =
      sentence.join(" ") + ".";

  }
}


document.querySelectorAll(".word-button[data-word]")
.forEach(button => {

  button.addEventListener("click", () => {

    const word = button.dataset.word;

    sentence.push(word);

    updateSentence();

  });

});


document.getElementById("clearPhrase")
.addEventListener("click", () => {

  sentence = [];

  updateSentence();

});


// =====================================
// 9. TEXT TO SPEECH
// =====================================

document.getElementById("speakPhrase")
.addEventListener("click", () => {

  if (sentence.length === 0) {

    alert("Please build a sentence first.");

    return;
  }

  if (!("speechSynthesis" in window)) {

    alert("Text to speech is not supported.");

    return;
  }

  const text = sentence.join(" ");

  const speech = new SpeechSynthesisUtterance(text);

  speech.lang = "en-US";

  speech.rate = 0.9;

  window.speechSynthesis.cancel();

  window.speechSynthesis.speak(speech);

});


// =====================================
// 10. SIGN ANIMATION DEMO
// =====================================

const animationDescriptions = {

  "Hello": "Visual greeting animation demo.",

  "Thank you": "Visual appreciation animation demo.",

  "Help": "Visual assistance animation demo."

};


document.querySelectorAll(".animation-button")
.forEach(button => {

  button.addEventListener("click", () => {

    const word = button.dataset.animation;

    const hand = document.getElementById("animatedHand");

    const title = document.getElementById("animationTitle");

    const description =
      document.getElementById("animationDescription");

    title.textContent = word;

    description.textContent =
      animationDescriptions[word];

    hand.classList.remove("playing");

    void hand.offsetWidth;

    hand.classList.add("playing");

  });

});


// =====================================
// 11. CAMERA BUTTON EVENTS
// =====================================

startButton.addEventListener("click", startCamera);

stopButton.addEventListener("click", stopCamera);


// =====================================
// 12. INITIALIZE APP
// =====================================

initializeModel();
