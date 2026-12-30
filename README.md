# Capuchin Depths

A deep-sea research game for VR headsets, computers and phones. You are a capuchin. Leave the pod, swim out, scan animals, get the data home.

## Play it

**In a headset or browser:** https://lele-claude.github.io/capuchin-depths/ (rooms included)

Computer (includes lobbies):

    npm install
    npm start

Then open http://localhost:8080.

Headset: VR in a browser needs an **https** address.

- **Static host** (GitHub Pages, itch.io, Netlify): upload `public/`. Rooms connect players directly, using the free PeerJS broker (0.peerjs.com) to find each other.
- **Your own server:** deploy this folder to a host that runs Node (start command `npm start`). One address serves the game and its lobbies, and players never connect to each other.
- **Split:** host `public/` anywhere and add `?server=wss://your-node-host/ws` to the address.
- **Home network:** put `cert.pem` and `key.pem` beside `server.mjs` and it serves https itself.

## Controls

| | VR | Computer | Phone |
|---|---|---|---|
| Move on land | Push off the ground with your hands | WASD, Shift to run, Space to jump | Left thumb |
| Swim | Pull water back with your palms | WASD towards where you look, Space up, C down | Left thumb, look with right |
| Sea scooter | Squeeze both grips and point; left trigger boosts | Hold Shift, steer by looking, Space boosts | Scooter button, Up boosts |
| Scan | Hold right trigger | Hold left mouse | Scan |
| Lamp | A or X | F | Lamp |
| Turn | Right stick | Mouse | Right thumb |
| Volume | Left stick up or down | O, or Settings button | Settings button |
| Computer | Poke the keys | E or click, Tab to leave | Tap the keys |

## Cosmetics

Glasses, wizard hat, scarf, pickle, octopus buddy and Jasmine Shoulder Bud, a small grey staffy who rides on your right shoulder. Touch them on the racks beside the pod's mirror (or click them), or use the COSMETICS page of the pod computer or the Settings button. Other players see what you wear. Legs are a choice too, in Settings; they kick when you swim.

## Submarine

Parked at Relay 1. Press E (B or Y in VR, Sub on a phone) beside it to get in or out. On a screen it drives where you look; in VR the left stick drives and the right stick turns and climbs. Midwater sharks cannot hurt it. Abyss monsters take 20% of the hull per hit, the kraken 40%. Parking by Relay 1 repairs it. When it explodes you are thrown clear, and five seconds later a new one builds itself out of toy bricks at Relay 1. Each player has their own; others see it while you drive.

## The Goliath

A giant submarine with a glass nose and a deck you can walk around on. It costs 5000 points on the GEAR page, once. Swim to Relay 1 and press E (B or Y in VR, Call on a phone) to have it printed there, or to bring it back from wherever you left it. Climb aboard from any side, walk to the nose to take the helm, or to the ring near the back to dive out. Friends can come aboard, even while it is moving, and walk around on the deck wherever you drive. Nothing can break it. Its giant searchlight points where the pilot looks and shows the Trench two to three times further away; F (A or X in VR, Lamp on a phone) switches it. Its brightness is a slider in Settings, or OPT 3 on the SUB PAINT page.

## The Arctic

Press the big red ARCTIC button in the pod to fly to a second map with islands, icebergs and a station. Eleven real species live there, from both ends of the Earth: orca, beluga, narwhal, harp seal, leopard seal, gentoo and emperor penguins, walrus, polar bear, Arctic cod and lion's mane jellyfish. Animals on the ice can be scanned from the ice. Leopard seals bite, and polar bears chase you until you jump in the water or get far enough away. The polar station has a main hall with a full computer (the same one as in the pod), a live map table that shows every big animal, and a board of the species you have found; a glass dome with a telescope for the northern lights; and a dome with bunks and a kitchen. Walking in banks your data, and so does Relay 4 outside. The blue HOME button flies you back.

## The Tropical Sea
Fly there with the green button in the travel building on the beach. It is a third map (`TROP` in `public/js/world.js`, built in `tropic.js`) with an island, a research hut and two seas:

- **Coral Shaded Shallows** (sea 6): ten animals and nothing that can hurt you.
- **Tropical Kelp Forest** (sea 7): ten fish and two sharks that need three bites. The Soupfin charges the spot where it first saw you. The Sevengill stalks you from behind for 2.5 seconds, then ambushes; look at it and it comes at once, but at a quarter of the speed.

Each animal has its own mind in `tropiclife.js`; bodies and skins are in `tropicfish.js`. They get their models in the background after the game has started. Coral and kelp switch to a rough copy further away (`Field` in `tropic.js`).

Relays are orange at home, blue in the Arctic and green in the tropics, and each place counts from Relay 1. The green one, where the kelp begins, also makes your submarine and the Goliath. The research page shows a portrait of every animal, taken from its model (`pictures.js`), or its shadow until you have logged it.

The **Qalupalik**, from Inuit stories, lives under the ice. Stay within about two metres of one spot on open ice for 8 seconds and she takes you. She hums first, then the ice cracks: keep moving. The area around the station is safe. She can be scanned while diving.

## Playing together

- **Ride along:** get close to a friend's submarine while they drive and press E (B or Y in VR). Two passengers fit.
- **Revive:** when you go down in a room, friends have 25 seconds to reach you. Hold E, hold Revive on a phone, or keep a hand on them in VR, for 3 seconds. A revived player keeps their data.
- **Friends:** add someone from your room, or swap friend codes in Settings. Both must agree. Friends see when you play and can join your room from Settings or the FRIENDS page. Your list is kept in your browser, not on a server; friends' games connect directly.
- **Voice chat:** you hear anyone in your room who is talking, by distance. Your own microphone is off until you turn it on in Settings, on the VOICE page or with M. Voices travel over the room's own connection. The badge at the bottom left shows your state and how many people really received your voice; M, a tap on it, or a click of the left stick in VR mutes. Settings can mute single players or everyone. Talking needs https and a microphone.
- **The two giants:** the Kraken and the Leviathan collide along their whole bodies, tentacles included, with submarines and divers. The Kraken wraps its arms around a Goliath, drags it to the edge and throws it into the Trench; the Leviathan swims past and hits with its tail. The anchor beats both. Shapes, shader and attacks are in `public/js/titans.js`.
- **Collisions and the anchor:** animals bump into both submarines. Small fish are pushed aside; big ones throw the hull a few metres, depending on weight and speed (`public/js/impact.js`). G (X in VR, Anchor on a phone) drops an anchor on up to 90 m of chain, which stops the submarine being thrown. It does not stop damage to the small submarine.
- **Owner tag:** a gold OWNER sign that only the holder of the secret owner code can wear. The code is typed at the bottom of Settings, or on the HELP page of the pod computer, and is never sent to anyone; other players' games check a signature. The public half is in `public/js/owner.js`.
- **Reporting:** press Report beside a player in Settings, use the REPORT page of the pod computer, or in VR hold the left stick in anywhere. The player is muted and hidden at once and stays blocked on later visits; Settings can unblock them. Reports are kept on the player's device until a Google Form is set in `public/js/safety.js`.
- **Paint:** pick hull and trim colours on the SUB PAINT page or in Settings.

## World

- **Day and night** take 16 minutes, and storms roll in now and then. Both follow the clock, so everyone sees the same sky. Very rarely the sea draws back and a tsunami comes: climb the hill or dive deep.
- **The Sunken City** lies on the left side of the Midwater. Its treasure chests refill every day. A moray guards it.
- **Secret caves:** three, each with crystals by the entrance and a cosmetic inside.
- **Radar:** an upgrade on the GEAR page. It shows secret caves and golden animals within 60, 130 or 300 m, with arrows for above and below. R hides it; in VR it sits on the right wrist.
- **Camera:** P or the Photo button (right stick click in VR); V or Film records up to a minute on a screen. Photos hang in the pod and are kept in Settings, only in your browser.

## Rules

- Data only counts once you reach the pod or a relay beacon. Die first and it is gone.
- Bank 5 species from a sea to be cleared for the next. The computer's DIVE MODE page has a free-dive option and a sled to each open sea.
- Four seas: the Sunlit Shallows, the Midwater, the Abyss and the Trench. Clearance for the Trench takes 6 Abyss species. Something 48 metres long lives there.
- Two golden animals are always hiding somewhere in the sea. A banked golden one is worth ten times the points.
- Banked species move into the aquarium at the back of the pod.
- Jasmine barks at dangerous animals before you can see them, from the side they are on, and yips when she smells gold.
- Shallows: nothing hurts you. Midwater: sharks bite, about three bites kills. Abyss: if a monster fully notices you, it kills you. Lamp off, slow movement, distance and rocks all keep you hidden.

## Releasing a change

Run `npm run stamp` before committing. It gives every file the same version, and open pages reload themselves when a newer one is out.

## Good to know

- With direct rooms, the first player in a room hosts it, and the host and guests can technically see each other's IP address. If the host leaves, the others reopen the room by themselves. Some strict school or work networks block direct connections; a Node server avoids both.
- One player's game runs the animals for the whole room, so everyone sees the same ones. It keeps going if they switch tabs or take their headset off, and if they leave, someone else's takes over. Settings says whether sharing is working.
- There is no name filter.
- The small aquarium fish are drawn 5 to 7 times life size so you can see them. Deep-sea fish are drawn monster size.
- Animals: `public/js/species.js`. Behaviour: `fauna.js`. Movement: `main.js`. Add `?debug` to the address for a `G` object in the console.
