# Beyond the Screen — Gesture User Interfaces

A five-slide interactive presentation about user interfaces, with a live hand-gesture zoom demo.

## Slides

1. Introduction
2. Types of user interfaces
3. How gesture interfaces work, with a short embedded video
4. Applications
5. Live hand-tracking demo

## Presenting

Open `index.html` in a modern browser. Use the **Next / Back** controls, the arrow keys, or swipe left and right on a touch screen. Use the ⛶ button for full screen.

On the last slide, press **Start hand demo** and allow camera access to try the gesture interaction. Move both hands apart to zoom the sample page in, or closer together to zoom out. The camera is only requested after the button is pressed; hand tracking runs in the browser. Use the slider and plus/minus buttons if you do not want to use a camera.

For camera access, host the site on HTTPS (for example, GitHub Pages) or open it on localhost. The embedded video and presentation photos load from external sites and need an internet connection.

## Files

- `index.html` — slide content
- `style.css` — responsive presentation design
- `app.js` — slide navigation and the MediaPipe hand-tracking demo
