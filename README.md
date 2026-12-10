# LADYBUG GARDEN

A gentle 3D flying game for small children. Fly a ladybug between daisies, dahlias and sunflowers, land on a flower to hear its colour in Danish and English, and earn a spot for every new flower. Seven spots start a party, and the garden grows back in new colours. There is no losing, no timer and no score.

Keep an eye out: a few friends live in the garden, and some things only happen now and then.

**Play:** https://technicallytechnicaldesign.github.io/LADYBUG_GARDEN/

## How to play

- **Tablet, phone or PC:** hold a finger (or the mouse) to one side of the screen to turn, above or below to climb or dive. Tap to flap. Arrow keys and space work too.
- **Google Cardboard:** press the Cardboard button on the start screen, then put the phone in the headset. Look where you want to fly; the Cardboard button flaps. A rest screen appears after 10 minutes.

Everything is drawn and every sound is made in code; the game works offline once loaded.

## Run locally

Serve the folder over HTTP (ES modules do not load from `file://`), for example `python -m http.server`, and open `index.html`. The Cardboard mode needs HTTPS on a phone to read the motion sensor.

## Licence

Game code: MIT. Uses [three.js](https://threejs.org) r170 (MIT, see `vendor/LICENSE-three.txt`).
