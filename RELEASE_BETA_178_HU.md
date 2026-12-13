# KS Client Beta 1.0.78 – Meccs közbeni időzítés és a menük működése

- Az FPS-korlátozó két képkocka között szabadon hagyja a játék főszálát a bemeneti és hálózati eseményeknek. A menüelőnézetek többé nem állíthatják le a meccs közös képkockafüggvényét.
- A lobby és a menük nyugalmi CPU-terhelése csökkent. A KS beállításai a játék párbeszédablakai felett is megkapják a fókuszt, és a keresőmezőből is bezárhatók.

## Mi változott?

Az előző korlátozó késő képkocka után szinkron hívásokkal várhatott a következő rajzolásra. A játék közben tovább rajzolt, miközben a WebSocket-üzenetek feldolgozása hosszú időre megszakadhatott. Az új ütemező a várakozást külön szálra bízza. Az időközben törölt képkockákhoz érkező késői válaszokat figyelmen kívül hagyja. A játék továbbra is a Chromium által adott időbélyeget kapja.

Feloldott Chromium-korlát és beállított meccs-FPS mellett a kliens a bemeneti eseményekhez igazítja a megjelenítő munkáját. A korábbi tesztváltozat folyamatos láthatatlan animációját megszüntettük. 60 FPS felett egy megkésett böngészős képkocka két további megjelenítőfrissítést kérhet. A korlátlan mód nem kapott új FPS-határt.

Ez a működés a szoftveres WebGL-rajzolásra is kiterjed. Egy Windows WARP-próbában, szimulált egérmozgás mellett a korábbi 1.0.78-as tesztváltozat 180, 280 és 360 FPS-es cél esetén egyaránt körülbelül 55 FPS-re esett vissza. A javított változat ugyanebben a jelenetben mindhárom célértéket elérte. A tényleges sebesség a processzortól és a jelenet összetettségétől is függ.

Ilyen korlátozott meccsben az életerő- és állóképességsáv azonnal a játék aktuális értékét mutatja. A rövid értesítések és a sebzésjelző animációja a játék képkockáihoz igazodik. A kliens így kevesebbet dolgozik két rajzolás között. Az egér adatait, a mozgást és a találatok feldolgozását nem módosítja.

Az 1.0.77-ben egy takart előnézet és a játék által közösen használt frissítőfüggvény leállhatott. Ezt külön teszt reprodukálta. Amíg a játék rögzíti az egeret, a kliens a meccs összes frissítését átengedi.

## Lobby és beállítások

A kliens megszüntette az egész ablakra kényszerített folyamatos kompozitálást. A lobbyban, a Kirka menüiben és a KS beállításaiban a megjelenítő két képkocka között pihenhet. A Kirka Stats is figyelembe veszi a beállítások FPS-korlátját.

A lobby korlátja már induláskor és lapváltás közben is érvényesül. A Store kártyái kevesebb elmosást és árnyékot használnak. A Kirka TV képernyőn kívüli YouTube-előnézetei a látható terület közelében töltődnek be. A már lejátszott videók működése változatlan.

A KS beállításai egy már nyitott játékablak felett is megkapják a fókuszt, és feloldják az egér késve érkező rögzítését. A beállítások megnyitása bezárja a Kirka Stats ablakát. A gyorsbillentyű a keresőből is működik, a bezárás pedig eltünteti a nyitott listát akkor is, ha egy előnézet visszaállítása hibát jelez.

## Ellenőrzés

A nyugalmi lobbyban a lap és a grafikai folyamat együttes CPU-terhelése 0,30% volt, megegyezett az 1.0.77-ben mérttel. Egyes menük betöltésekor továbbra is előfordultak rövid terhelési csúcsok. A külön helyi terheléspróbában 280, 360 és 400 FPS mellett a CPU-használat 0,29–0,42 százalékponttal meghaladta az 1.0.77 értékét. A képkockaidő és a helyi üzenetek kézbesítési ideje a 99. percentilisnél javult.

Egy 75 másodperces Windows-meccsben 60-as cél mellett 2,5%, 360-as cél mellett 5,6%, korlátlanul 13,5% volt a kliens átlagos CPU-terhelése. A játék másodpercenként átlagosan 59,9, 351,9 és 1634,7 alkalommal frissült. Rövid tüskék még előfordultak. Ezután a KS saját, ellenfél kiejtésekor megjelenő jelzését is a képkockákhoz igazítottuk. Ezt az utolsó változtatást külön Electron-próbában, a valódi effekt kódjával ellenőriztük.

A menüjavítás előtti külön Windows-meccsekben, 280 FPS-es cél mellett a játék átlagos frissítési sebessége 278,8-ról 279,6 FPS-re változott. A fő WebSocket-kapcsolat két JavaScript-eseménye közötti leghosszabb szünet 1572-ről 108,1 ms-ra csökkent. A leglassabb 1% átlagos idejéből számított sebesség 131,1-ről 180,5 FPS-re javult. Abban a 90 másodperces próbában a játékos az eredeti Kirkához hasonló mozgásról és megfelelő találatjelzésről számolt be.

Korlátlan módban két rövid, 37–39 ms-os megakadás maradt a profilozott meccsben. A minták többsége ezekben az időszakokban WebGL-textúrafeltöltést mutatott. A javítás nem garantál állandó maximális FPS-t. A hálózati üzenetek tartalma, a játékosmozgás, a találati területek és a játék szabályai változatlanok. A szerver egyedi találat-visszaigazolásait nem tudtuk külön ellenőrizni.
