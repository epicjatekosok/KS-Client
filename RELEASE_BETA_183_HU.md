## KS Client Beta 1.0.83

- Egyetlen Windows x64 telepítő szolgál az új telepítésre és a béta frissítésére. Az asztali parancsikon és a tálcára rögzítés külön választható. A rögzítést a Windowsban kell jóváhagyni.
- A lövedék, a lövéscsík és a becsapódás a Kirka új rajzolási módjához igazodik. A lövedék fejének színe és átlátszósága független a csík elhalványulásától.
- A 2×, 4× és 8× szűrés a Kirka 0.44.6 több textúráján működik, az élsimítástól függetlenül. A játék alapértéke is választható. Módosítás után töltsd újra a Kirkát.
- A téma a cserére, a klánlistára, az aukciókra, a hírekre, a feltételekre, a küldetésekre, a ládaesélyekre, az élő listára és a Kirka beállításaira is kiterjed.
- A csereablak tárgyain és ajánlatain is elérhető a Kirka Stats. Piaci szűrő vagy megerősítő ablak megnyitásakor a gombok nem takarják el a tartalmat.
- A nagy menük megnyitásakor kevesebb stílust kell kiértékelni. A Kirka Stats gombjainak görgetés közbeni cseréje már nem indítja újra a teljes tárgylista ellenőrzését.
- A frissítési előzményekben a legutóbbi kiadás leírása automatikusan megnyílik.

### Teljesítménymérés

Négy rövid meccspróba Windows 11-en, RTX 5070 Ti kártyával. A táblázat körönként 76 félmásodperces, fókuszban és egérzárral töltött mintát tartalmaz a 2. és 40. másodperc között. Az FPS a játék képkockahívásaiból számolt érték. A fizikai képernyő frissítését nem mértük. Az 1% low és 0,1% low a leghosszabb megfelelő arányú képkockaközök átlagának reciproka.

| Mód | Átlag | 1% low | 0,1% low | P95 / P99 / P99,9 (ms) | Max. (ms) | 16,7 ms felett |
| --- | ---: | ---: | ---: | --- | ---: | ---: |
| Chromium 144 Hz, eredeti | 143,9 | 125,1 | 77,5 | 7,1 / 7,2 / 8,1 | 20,7 | 2 |
| Chromium 144 Hz, egyedi | 144,0 | 131,7 | 101,4 | 7,1 / 7,2 / 7,7 | 15,8 | 0 |
| Korlátlan, eredeti | 2199,4 | 474,5 | 93,1 | 0,7 / 0,9 / 2,0 | 18,1 | 43 |
| Korlátlan, egyedi | 2122,9 | 491,0 | 108,3 | 0,7 / 1,0 / 2,1 | 18,2 | 34 |

Az első két körben a 360-as klienscél ellenére a Chromium indítási korlátja 144 Hz maradt. A következő két próba előtt feloldottuk a korlátot a külön mérőkliensben, és a játékban nulla volt az aktív limit. A korlátlan eredeti körben 83 617, az egyediben 80 730 időközt mértünk. A Fire, Fire Trail és Burn használata mellett az átlag 3,5%-kal alacsonyabb volt. A második kör utolsó 13 másodpercében különösen visszaesett a képkockasebesség. Ezalatt a CPU-terhelés is csökkent.

A bal gomb lenyomása nem igazolt lövés. Lenyomva tartva 7,40, illetve 12,59 másodpercnyi időközt mértünk. Az átlag 2008,2 és 1906,4 FPS volt, a P99 1,1 és 1,2 ms. A 16,7 ms-nál hosszabb szünetek gyakorisága lenyomva 1,08 és 1,03 másodpercenként, felengedve 1,14 és 0,83 másodpercenként. A rövid, nagyjából 17 ms-os szünetek sokszor fél másodpercenként ismétlődtek. A jelenetek eltértek, és a mérés is fél másodpercenként mintavételezett. A szünetek oka és az effektek valós többletköltsége a két körből nem különíthető el biztosan.

| Helyzet | Kliens CPU, átlag / csúcs | Teljes GPU, átlag / csúcs | GPU átlagos teljesítményfelvétele |
| --- | --- | --- | ---: |
| Lobby | 0,98 / 6,66% | 3,26 / 49% | 24,41 W |
| Kirka beállítások és natív menük | 1,16 / 2,12% | 1,93 / 16% | 23,79 W |
| Hub és egyéb oldalak | 1,49 / 13,80% | 1,53 / 29% | 20,54 W |
| Store | 1,45 / 5,61% | 3,81 / 35% | 18,81 W |
| Klánok | 0,74 / 3,18% | 1,68 / 18% | 17,10 W |
| Küldetések | 0,88 / 1,93% | 1,47 / 14% | 22,01 W |
| Korlátlan, eredeti | 15,30 / 16,51% | 37,13 / 44% | 83,76 W |
| Korlátlan, egyedi | 14,75 / 16,55% | 33,89 / 43% | 83,34 W |

A menüadatok a két első körből, a menügyorsítás előtti állapotból származnak. A kliens CPU-adatát az Electron folyamatainak összege, a GPU-ét az időben legközelebbi nvidia-smi minta adja. A többi alkalmazás is terhelhette a kártyát. A játékba lépés előtti utolsó 5,5 másodperc külön maradt, mivel a natív menük jelzője a pályabetöltéskor is aktív. Az újabb mérésben a betöltéskor tapasztalt 285 ms-os szünetnél nem volt nyitva a Kirka Settings. A Hub és egyéb menükben a leghosszabb időköz 167,1 ms volt.

### Elkülönített visszamérés

A javítás előtti és utáni állapotot azonos, helyben generált elemekkel, váltott sorrendben, változatonként nyolc megnyitással teszteltük. Az 1800 tárgyas piac felépítésének és elrendezésének mediánja 44,2-ről 29,6 ms-ra, a 280 vezérlős beállításoké 21,05-ről 15,15 ms-ra csökkent. A piacnál a statisztikagombok keresése 25-ről 16 alkalomra csökkent. 190 mintabeli elem számított stílusa változatlan maradt. Az eredmény a helyi tesztoldalra érvényes.

A WebGL-terhelési próba futásonként 8192 rajzoláspárt vizsgált változatonként. Egy öt példányos lövedék- és egy húsz példányos becsapódásrajzolásra jutó medián a legutolsó próbán 3,71 és 3,91 mikroszekundum volt. Minden 512 pár után történt egy visszaolvasás. Ez az adat a kötegelt WebGL-teszt költségét méri. A meccsben előforduló akadásokat önmagában nem magyarázza meg.

A külön azonosítójú Windows 11-es telepítővel sikerült a tiszta telepítés, az 1.0.82 frissítése, mind a 151 fájl ellenőrzése és az eltávolítás. A csereablak próbája helyi mintán történt. A tálca állapotának lekérdezése sikerült, a valódi rögzítést és a Windows 10-et ebben a körben nem próbáltuk.
