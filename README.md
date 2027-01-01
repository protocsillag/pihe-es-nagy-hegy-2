# Pihe és a négy hegy

3D mászós mesejáték kisgyerekeknek, telefonra és tabletre, magyar és angol hanggal. Pihe a Kékesre, a Fudzsira, a Kilimandzsáróra és a K2-re mászik fel, egy baráttal, akit a gyerek rajzol.

Ez a **harmadik kör** állapota. Mindhárom új hegyen három-három új szint van az alja és a csúcs között: sziklafalak, amiket kapaszkodóról kapaszkodóra kell megmászni, libegő, guruló kövek, szél, összegyűjthető felszerelés és nyolc új feladvány.

## Kipróbálás

Sima weboldal, nem kell hozzá építés. GitHub Pages bekapcsolása után (Settings, Pages, Branch: `main`, mappa: `/ (root)`) itt indul: https://protocsillag.github.io/pihe-es-nagy-hegy-2/

Telefonon a böngésző "Főképernyőhöz adás" gombjával telepíthető, és utána internet nélkül is elindul.

Saját gépen: `python3 -m http.server` ebben a mappában, majd http://localhost:8000

## Források

- A hangok egy része az ElevenLabs (https://elevenlabs.io) ingyenes csomagjával készült, ezek csak nem üzleti célra használhatók. A többi mondatot gépi hang mondja.
- Three.js, MIT licenc: `lib/three-LICENSE.txt`. Baloo 2 betűtípus, OFL: `font/OFL-Baloo2.txt`.
