## KS Client Beta 1.0.87

- A Gyorsbeállítások a Kijelző fölött nyílik meg. Egy helyen állíthatod a teljes képernyős indítást, a menü és a játék felbontását, az élsimítást, a textúraszűrést, az egyedi megjelenést és a Textúra nélkül módot.
- Állíts be FPS-korlátot, vagy engedélyezd a Chromium kísérleti feloldását. Itt szabályozhatod a Beállítások terhelését, a menük védelmét korlátlan módban, a lobby és a háttér korlátozását, valamint mindhárom FPS-célértéket.
- Külön gomb vezet a teljes célkereszt-szerkesztőhöz, az élő előnézethez és a mentett profilokhoz, illetve a gyári színpalettákhoz. Az eredeti menük is megmaradtak. A közös beállításokat és csoportokat csillag jelzi.
- A saját és más játékosok profilján az azonosító melletti Kirka Stats gomb a KS kiemelőszínét használja. Követi a témaváltást, és az azonosító másolása külön kattintható marad.
- A kliens kihagyja a WebGL-textúrafeltöltés már érvényes beállításainak ismétlését. Az értékváltozások továbbra is érvényesülnek, a grafikus környezet elvesztésekor a gyorsítótár kiürül. Az FPS-korlát, a felbontás, a szimuláció és a találatkezelés változatlan.
- Mozgalmas jelenetekben korlátlan módban még előfordulhat 1600 alatti FPS. A két mérésben a leglassabb képkockák átlaga javult, az átlagos FPS hasonló maradt.

### Korlátlan FPS mérése

Két 90 másodperces meccset mértem 2560×1440 képponton, RTX 5070 Ti-vel. Két másodperc bemelegítés után minden másodpercben négy 250 ms-os szakasz következett a régi, az új, az új, majd a régi kóddal. Így meccsenként mindkét változatra körülbelül 44 másodperc jutott.

| Élsimítás / szűrés | Átlagos FPS | 1% low | 0,1% low | P99 időköz | Leghosszabb időköz |
| --- | ---: | ---: | ---: | ---: | ---: |
| Ki / alap | 1708,5 → 1715,3 | 610 → 674 | 290 → 376 | 1,2 → 1,1 ms | 7,1 → 8,6 ms |
| Be / 8× | 1617,1 → 1614,0 | 601 → 642 | 279 → 354 | 1,2 → 1,2 ms | 7,3 → 6,5 ms |

A mérés a Chromium animációs visszahívásai közötti időt rögzítette. A low értékek a leglassabb 1%, illetve 0,1% időközeinek átlagából számolt FPS-t mutatják. A monitoron megjelenő képkockák száma eltérhet. A pályán látott jelenetek változtak, így a két sorból az élsimítás vagy a szűrés önálló költsége nem állapítható meg. Az egyik mérésben a leghosszabb időköz nőtt, az átlagos FPS-ben nem volt következetes javulás.

### Mi történik az 1600 FPS alatti szakaszokban?

2000 FPS mellett átlagosan 0,50 ms jut egy képkockára. 1600 FPS-hez 0,625 ms, 1500-hoz 0,667 ms tartozik. Egyenként rövid, de folyamatosan ismétlődő többletfeladatok is okozhatnak ekkora eltérést.

Az alábbi összehasonlításban a 88 teljes másodpercet egyenként értékeltem. Minden másodpercben a régi és az új kód is futott. A lassú szakaszok 1600 FPS alattiak, a gyorsak legalább 1950 FPS-esek. A közteseket kihagytam a két csoport összehasonlításából.

| Élsimítás / szűrés | Szakasz | Másodpercek száma | Átlagos FPS | Játék képkockafüggvénye | Rajzolási hívás/kép | Mátrixfeltöltés/kép |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Ki / alap | Lassú | 27 | 1475 | 0,328 ms | 14,5 | 19,0 |
| Ki / alap | Gyors | 8 | 2104 | 0,219 ms | 9,8 | 7,7 |
| Be / 8× | Lassú | 46 | 1465 | 0,343 ms | 14,6 | 20,5 |
| Be / 8× | Gyors | 6 | 2043 | 0,212 ms | 8,7 | 7,7 |

A képkockafüggvény futási ideje és a másodpercenkénti FPS közötti korreláció −0,83, illetve −0,87 volt. Ez összefüggés a jelenet rajzolási költségével. Önmagában nem azonosít minden okot. A teljes GPU átlagos kihasználtsága a két kör alatt 30,1% és 34,4% volt, a kártya átlagosan 77,0 és 88,1 wattot vett fel. Ezek az adatok nem különítik el az összes többi folyamat terhelését.

A kliens négy, textúrafeltöltés előtti WebGL-beállítás ismétlését szűri ki. Az élsimítás nélküli meccsben 454 216, illetve 304 tényleges pixelStorei hívás jutott a régi és az új szakaszokra. Élsimítással és 8× szűréssel 447 784 és 348 volt ugyanez. Az egyes szakaszokban nem pontosan ugyanaz a jelenet futott. A beállítások módosítását, hibás értékek kezelését és a grafikus környezet helyreállítását külön WebGL2-teszt ellenőrizte.

Az első, külön profilozott 90 másodperces próbából kimaradt a végleges játékfelbontás ellenőrzése. A fenti táblázatok csak a két további, végig igazolt 2560×1440-es próba adatait tartalmazzák. A mérőkód maga is jelent némi többletterhelést. A meccsek után a szokatlan típusú WebGL-paraméterekhez külön ellenőrzés került a kódba, amit a csomagolt változaton automatizált teszt vizsgált.
