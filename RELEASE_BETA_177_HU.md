# KS Client Beta 1.0.77 – Részletes változáslista

## Meccs közbeni rajzolás és hang

A játék ugyanazt a 8×8-as lebegőpontos adattextúrát sokszor újra feltöltheti. A kliens mind a 256 összetevőt bitenként összeveti az előző állapottal. A változatlan adatot kihagyja, a módosított értékeket továbbítja. Más írás, eltérő feltöltési mód vagy a grafikus környezet elvesztése esetén a gyorsítótár érvényét veszti. A rajzolási célként használt textúrákat kihagyja az optimalizálásból.

Amíg a játék rögzíti az egeret, a takart menüelőnézetek szünetelnek. A térhangzás folyamatos mozgásnál kevesebb időzítőt igényel. A korlátlan mód továbbra is a Chromium saját képkockáit használja, új FPS-korlát nélkül.

## Alacsony képkockasebesség

Szoftveres rajzolásnál a kliens már 960×540 képpontnyi rajzfelülettől figyeli, hogy a korábban beküldött munka elkészült-e. Kisebb felületeken terhelési csúcsok után ellenőriz. Ha három rajzolási feladatból a legrégebbi még várakozik, a böngésző időt kap az egérmozgás és a többi esemény feldolgozására. A várakozás időkorlátos. A kliens az animáció végén, megszakításakor és a grafikus környezet cseréjekor felszabadítja a jelzőket. Ez a védelem hardveres gyorsítás mellett inaktív. Túlterheléskor a rövidebb várakozási sorért cserébe csökkenhet a beküldött képkockák száma.

Az adaptív felbontás tartós terhelés esetén lép működésbe. Ha a 720p javulást hoz, de három további mérés alatt is túl alacsony az FPS, a kliens hamarabb próbálja ki az 540p-t. Ha ez a lépés kevés javulást hoz, visszaáll 720p-re. A folyamatban lévő kalibrációt egy ismételt jelzés már nem indítja újra. A profil FPS-beállításának kézi felülírásakor a felület az egyéni profilt jelzi.

## Egér és képkockaütemezés

A 125–4000 Hz-es bemenet továbbra is külön kapcsoló nélkül használható. A kliens nem változtat az érzékenységen és nem illeszt be köztes mozgásokat. Fix FPS mellett a pontos időzítés a már eltelt üzenetküldési időt levonja a várakozásból. A diagnosztika több esemény esetén is beleszámítja az utolsó egérmozgást. A böngészőnek átadott minták száma, a mozgást tartalmazó képkockák száma és a monitor képfrissítése eltérhet.

## A tesztek határai

Három Windows-meccset mértünk fizikai 1000 Hz-es egérrel. Az első két kör a hibakeresést szolgálta. Az utolsó 90 másodpercben ugyanabban a meccsben váltogattuk a régi és az új rajzolási útvonalat Ryzen 9 7900 és RTX 5070 Ti mellett. Az új kód 20 562 ismételt feltöltést hagyott ki. A jelenetek terhelése eltért, az új kódra közel kétszer annyi adattextúra-kérés jutott.

| Korlátlan FPS, aktív játékablak | Korábbi kód | Javított kód |
|---|---:|---:|
| Átlagos játék-FPS | 1859,7 | 1825,0 |
| 1% / 0,1% low FPS | 390,9 / 73,1 | 436,6 / 92,7 |
| Képkockaidő P95 / P99 | 0,8 / 1,1 ms | 0,8 / 1,1 ms |
| Leghosszabb képkockaköz | 23,9 ms | 18,1 ms |
| 12 ms-nál hosszabb szünetek | 57 | 43 |
| Windows-képküldések közti idő P99 | 5,25 ms | 4,89 ms |
| Az egérmozgás kora rajzoláskor, P95 | 0,7 ms | 0,7 ms |

Ebben a körben az átlag 1,9%-kal alacsonyabb volt. A leglassabb rövid mérési szakasz 1249-ről 1347 FPS-re javult. Körülbelül 17 ms-os szünetek továbbra is előfordultak. Az eredményből nem következik minden meccsre érvényes gyorsulás. A játék képkockahívása, a Windows képküldése és a monitoron megjelenő kép külön mérőszám.

A helyi generált egérmozgás és a külön Windows-próba a 125, 250, 500, 1000, 2000 és 4000 Hz-es célokat is lefedte. Fizikai 1000 Hz feletti eszköz nem állt rendelkezésre. A 4000 Hz-es helyi próbán korlátlan módban közel 3999 minta jutott el a böngészőhöz másodpercenként. Ebből nem számolható ki a teljes egértől a megjelenítésig tartó késés. Korlátozott processzorral és szoftveres rajzolással nem igazolható minden integrált GPU teljesítménye, illetve az összes fekete villanás megszűnése.

Bemelegítés után, két adattextúrával és generált 1000 Hz-es mozgással ugyanazt a WebGL-jelenetet verziónként négyszer, 12 másodpercig futtattuk. Az átlag 1733,5-ről 1727,3 FPS-re változott, a P95 képkockaidő mindkét verzióban átlagosan 0,725 ms volt. Ez a próba nem mutatott egyértelmű átlagos FPS-növekedést.

## Szoftveres rajzolás terhelés alatt

A [720p-s összehasonlításban](https://github.com/epicjatekosok/KS-Client/actions/runs/49102621453) a Chromium SwiftShadert használt két, illetve négy logikai processzorral. Az 53 képkockánként végzett szinkron képpontolvasásnál verziónként két mérés átlaga alapján a nagy megakadások rövidültek, miközben az átlagos FPS csökkent és a P95 képkockaidő nőtt.

| Terhelés | Átlagos FPS | P95 képkockaidő | P99 képkockaidő |
|---|---:|---:|---:|
| 2 logikai processzor, hatszoros JS-lassítás | 62,5 → 58,1 | 14,6 → 28,2 ms | 525,9 → 58,4 ms |
| 4 logikai processzor, háromszoros JS-lassítás | 105,3 → 84,7 | 6,6 → 17,4 ms | 400,2 → 37,3 ms |

Amikor a bemelegítés után csak a mérés végén olvastunk vissza képpontot, a régi változat sokkal gyorsabban küldte a munkát, mint ahogy a rajzoló elvégezte. Az utolsó ellenőrzés ideje két processzornál 12,26 másodpercről 49 ms-ra, négynél 14,29 másodpercről 33 ms-ra csökkent. A befejezést is beleszámítva a feldolgozási sebesség 126-ról 59, illetve 159-ről 86 képkockára csökkent másodpercenként. Ezek mesterséges túlterhelési próbák. A módosítás célja, hogy a szoftveres rajzoló túlterhelésekor rövidebb legyen a sor, és a kép frissebb bemenetet tükrözhessen.

## Windows

A telepítő és a külön mappába kicsomagolható Portable ZIP ugyanazt az Electron-változatot és a korábban elfogadott licencverziót használja. Windows 7-es csomag nem készül.
