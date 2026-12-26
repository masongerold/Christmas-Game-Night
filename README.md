# Christmas Game Night

A party game night for one TV and a room full of people.

- `index.html` is the TV. It runs all six games by itself, with no phones needed.
- `play.html` is what guests get when they scan the code on the TV's "Play with phones" screen.
- `net.js` connects the two through free public MQTT relays. Messages are encrypted with a key made from the room code.
- `keys.js` has the Thumb Race keyboards for phones, `snow.js` the snow outside the games, and `mic.js` recording for Backwards Carols.
- `vendor/` holds [MQTT.js](https://github.com/mqttjs/MQTT.js) 5.18.1 and [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 2.0.4, both MIT licensed.

`test/phones.mjs` plays a full round with simulated phones. By default it uses the real relays. `RELAY=local` uses a local one.

## Starting over

**Start everything over** is at the bottom of the home screen and of Teams, and in operator mode. It clears scores, teams, players and rounds after asking. The join code, the operator's phone, the pasted guest list and your own content stay.

## Operator mode

One phone can run the whole evening. Join with it, then on the laptop open the join screen, scroll below the teams and choose that name under **Run the games from this phone**. That phone gets a Play / Operator switch. Operator shows whatever can be pressed on the TV right now, plus every score. The laptop keeps working.
