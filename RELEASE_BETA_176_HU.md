# KS Client Beta 1.0.76 – Részletes változáslista

**Windows x64** · [Telepítő és Portable ZIP](https://github.com/epicjatekosok/KS-Client-Updates/releases/tag/v1.0.76-beta)

Az 1.0.76-ban tartós lassuláskor gyorsabban reagál az adaptív felbontás, álló helyzetben kevesebb munkát végez a térhangzás, és korlátozott FPS mellett frissebb egérmozgás juthat el a játékhoz. A telepítő és a Portable mostantól tartalmazza a KS Client 1.0-s licencét.

## Meccs közbeni teljesítmény

A **Display → Game resolution preset → Adaptive** beállítás a belső rajzfelület méretét igazítja a terheléshez. A kisebb felbontás növelheti az FPS-t, a kép viszont lágyabbá válhat. A natív és fix felbontások továbbra is a kiválasztott méretet használják.

- Három egymást követő, súlyos lassulást jelző minta után a kliens több felbontási lépcsőt is átugorhat. Egyetlen lassú képkocka kevés az átméretezéshez.
- Ha a kisebb méret túl kevés gyorsulást hoz, a kliens visszaállítja az előző felbontást. Legalább 30 másodperc és jelentősen megváltozott terhelés után ugyanabban a meccsben újra próbálkozhat.
- Ha az FPS-cél és a monitor frissítési frekvenciája is hiányzik, az Adaptive 60 FPS-hez viszonyítja a sebességet. Korlátlan módban továbbra is szabadon futhat a játék.
- A térhangzás közös időzítőt használ a hallgató helyzetéhez és irányához. Álló helyzetben kihagyja az ismétlődő értékeket, visszamozduláskor pedig elveti az időközben elavult frissítést.

## Egérmozgás és képkockaidőzítés

Aktív meccsben, bekapcsolt bemeneti prioritással, 120–999 FPS közötti korlátnál a kliens a rajzolási feladat után végzi el a szükséges időzítési korrekciót. Így a beérkezett mozgást hamarabb megkaphatja a játék. Az FPS-korlát megváltoztatása és a meccs elhagyása érvényteleníti a függőben lévő várakozást.

Az automatikus mód követi a játék kifejezett bemeneti kérését. Egyébként gyorsítás nélküli relatív egérmozgást kér, és ha ez nem támogatott, visszatér a normál bevitelre. A nagy mintavételű egérhez nincs szükség külön kapcsolóra. A fizikai lekérdezési ütemet az egér beállítása határozza meg.

A **Diagnostics / Info → Measure mouse look** indítása után a meccsben öt másodpercig folyamatosan mozgasd az egeret. Az eredmény megmutatja a böngésző mintáit, az egéreseményeket, a mozgással frissült képkockákat, a játékciklusokat, valamint az esemény átadásának, a rajzoláskor felhasznált mozgás korának és a mozgások közti időnek a 95. percentilisét.

## Mit mértünk?

Windows 11-es gépen, 1000 Hz-es egérrel, egyetlen élő meccs rövid szakaszaiban váltogattuk a régi és az új időzítést. Az egérmozgás korát a böngésző eseményének időbélyegétől a játék rajzolási ciklusának kezdetéig mértük. A kijelző késése ezen kívül esik.

| FPS-korlát | Mozgás kora rajzoláskor, medián | Windows-képküldési időköz, P99 |
| --- | ---: | ---: |
| 144 | 6,8 → 0,6 ms | 8,08 → 8,74 ms |
| 180 | 5,6 → 0,6 ms | 7,08 → 7,52 ms |

Az új időzítéssel mindkét korlát mellett frissebb mozgás állt rendelkezésre. A ritka képküldési szünetek hosszabbak lettek. A P99-nél a mért időközök 99%-a legfeljebb ilyen hosszú volt. A jelenetek és az egérmozgások eltértek. A 4000 Hz-es próbához generált bemenetet használtunk 144, 180, 360 és 600 FPS mellett, illetve korlátlan módban.

A 21 másodperces WebGL-próbákban szoftveres rajzolással és mesterséges CPU-lassítással vizsgáltuk az adaptív felbontást. Mindkét változat 1080p-ről indult.

| Szimulált terhelés | 1.0.75 átlag | 1.0.76 átlag | Képkockaidő P99 |
| --- | ---: | ---: | ---: |
| 3× CPU-lassítás | 39,1 FPS | 48,2 FPS | 30,5 → 30,5 ms |
| 6× CPU-lassítás | 38,6 FPS | 47,0 FPS | 31,8 → 30,1 ms |

Az új változat 720p-re, majd 540p-re váltott. A régi 900p-ig csökkentette a felbontást. A tesztben maradtak 40 ms-nál hosszabb képkockák. A különböző fizikai gépeken és fix felbontáson az eredmény eltérhet.

## Licenc és frissítés

- A telepítő a fájlok telepítése előtt, a Portable az első indításkor mutatja meg a teljes angol licencet. Ez a korábbi feltételekről frissítő felhasználókat is érinti.
- Az elfogadást a kliens helyben, Windows-felhasználónként és licencverziónként tárolja. A két kiadás ugyanazt az elfogadást használja. Azonos feltételek mellett a további kliensfrissítések kihagyják ezt a lépést.
- A **Beállítások → Egyéb → A KS Client névjegye → Szerzői jog és licencek** alatt mindhárom dokumentum elérhető offline. A licenchez nincs háttérszolgáltatás vagy hálózati ellenőrzés.
- A saját fejlesztésű, zárt licenc alá tartozó összetevőkre a [KS Client EULA 1.0](LICENSE) vonatkozik. A [korábban megadott MIT-jogosultságok](LICENSE.MIT) és a [külső összetevők feltételei](THIRD_PARTY_NOTICES.md) továbbra is érvényesek.

A meglévő béta kliensben a Beállítások frissítési oldalán ellenőrizheted a verziót. Kézi telepítéshez futtasd a Setup EXE-t, vagy bontsd ki a Portable ZIP-et, és indítsd a `KS-Client.exe` fájlt. A letöltésekhez SHA-256 ellenőrzőösszegek, kiadási jegyzék, teszteredmény és aláírási állapot tartozik.
